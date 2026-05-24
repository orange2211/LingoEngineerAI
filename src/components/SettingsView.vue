<template>
  <div class="settings-view">
    <header>
      <h2>{{ t.account }}</h2>
      <p class="text-muted">{{ t.accountSub }}</p>
    </header>

    <section class="panel section-block">
      <div class="section-head">
        <h3>{{ t.engine }}</h3>
        <p class="text-muted">{{ t.engineSub }}</p>
      </div>
      <div class="engine-grid">
        <button
          v-for="engineOption in engines"
          :key="engineOption.id"
          class="engine-card"
          :class="{ active: engine === engineOption.id }"
          type="button"
          @click="updateEngine(engineOption.id)"
        >
          <div class="engine-icon" :style="{ background: engineOption.tint }">
            <el-icon><component :is="engineOption.icon" /></el-icon>
          </div>
          <div class="engine-body">
            <div class="engine-title">{{ engineOption.name }}</div>
            <div class="engine-desc">{{ engineOption.desc }}</div>
          </div>
        </button>
      </div>
    </section>

    <section class="panel section-block">
      <div class="section-head">
        <h3>{{ t.apiKeys }}</h3>
        <p class="text-muted">{{ t.apiKeysSub }}</p>
      </div>
      <div class="key-grid">
        <div class="key-row">
          <div class="key-label">{{ t.geminiKey }}</div>
          <el-input v-model="apiKeys.gemini" show-password />
        </div>
        <div class="key-row">
          <div class="key-label">{{ t.glmKey }}</div>
          <el-input v-model="apiKeys.glm" show-password />
        </div>
        <div class="key-row">
          <div class="key-label">{{ t.qwenKey }}</div>
          <el-input v-model="apiKeys.qwen" show-password />
        </div>
      </div>
    </section>

    <section class="panel section-block">
      <div class="section-head">
        <h3>{{ t.glossaryConfig }}</h3>
        <p class="text-muted">{{ t.glossaryConfigSub }}</p>
      </div>
      <input ref="glossaryInputRef" type="file" accept=".xlsx,.xls" class="hidden-file" @change="handleGlossaryImport" />
      <div class="glossary-row">
        <div>
          <div class="glossary-count">{{ t.glossaryCount }}: {{ glossaryTerms.length }}</div>
          <div class="text-muted glossary-hint">{{ t.glossaryHint }}</div>
        </div>
        <div class="glossary-actions">
          <el-button type="primary" plain :loading="importingGlossary" @click="triggerGlossaryImport">{{ t.importGlossary }}</el-button>
          <el-button plain @click="downloadGlossaryTemplate">{{ t.downloadGlossaryTemplate }}</el-button>
          <el-button plain type="danger" :disabled="!glossaryTerms.length" @click="handleClearGlossary">{{ t.clearGlossary }}</el-button>
        </div>
      </div>
    </section>

    <section class="panel section-block">
      <div class="section-head">
        <h3>{{ t.lang }}</h3>
        <p class="text-muted">{{ t.langSub }}</p>
      </div>
      <div class="lang-toggle">
        <el-button :type="lang === 'en' ? 'primary' : 'default'" @click="updateLang('en')">English</el-button>
        <el-button :type="lang === 'zh' ? 'primary' : 'default'" @click="updateLang('zh')">中文</el-button>
      </div>
    </section>

    <section class="panel section-block" v-if="canChooseDb">
      <div class="section-head">
        <h3>{{ t.dbLocation }}</h3>
        <p class="text-muted">{{ t.dbLocationSub }}</p>
      </div>
      <div class="db-row">
        <el-input :model-value="dbPath || (lang === 'zh' ? '默认应用目录' : 'Default app data')" readonly />
        <el-button plain @click="chooseDbPath">{{ lang === 'zh' ? '选择' : 'Browse' }}</el-button>
      </div>
    </section>

    <section class="panel section-block enterprise">
      <div>
        <h3>{{ t.enterprise }}</h3>
        <p class="text-muted">{{ t.enterpriseSub }}</p>
      </div>
      <el-button type="primary" plain>{{ t.configProxy }}</el-button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { ChatLineSquare, Cpu, MagicStick } from '@element-plus/icons-vue';
import { GlossaryTerm, i18n, Language, TranslationEngine } from '@/types';
import { open } from '@tauri-apps/api/dialog';
import { SETTINGS_KEYS, getDbPath, getSetting, initStorage, isTauriApp, setDbPath, setSetting } from '@/services/storage';
import { clearGlossaryTerms, downloadGlossaryTemplate, parseGlossaryWorkbook, setGlossaryTerms } from '@/services/glossaryService';
import type { DbPathResult } from '@/services/storage';

const props = defineProps<{
  engine: TranslationEngine;
  lang: Language;
  glossaryTerms: GlossaryTerm[];
}>();

const emit = defineEmits<{
  (event: 'update:engine', value: TranslationEngine): void;
  (event: 'update:lang', value: Language): void;
  (event: 'db-changed'): void;
  (event: 'glossary-updated'): void;
}>();

const apiKeys = reactive({
  gemini: '',
  glm: '',
  qwen: '',
});
const dbPath = ref<string | null>(null);
const glossaryInputRef = ref<HTMLInputElement | null>(null);
const importingGlossary = ref(false);
const canChooseDb = computed(() => isTauriApp());

const t = computed(() => i18n[props.lang]);

const engines = computed(() => [
  {
    id: 'gemini' as TranslationEngine,
    name: 'Gemini Pro',
    icon: MagicStick,
    desc: props.lang === 'zh'
      ? '智能推理翻译，适合跨团队协作语境。'
      : 'Reasoning-first translation for collaboration-heavy context.',
    tint: 'rgba(249, 115, 22, 0.15)',
  },
  {
    id: 'glm' as TranslationEngine,
    name: 'GLM-4.7',
    icon: Cpu,
    desc: props.lang === 'zh'
      ? '面向技术翻译的高精度大模型能力。'
      : 'High-accuracy model tuned for technical translation.',
    tint: 'rgba(14, 165, 233, 0.15)',
  },
  {
    id: 'qwen' as TranslationEngine,
    name: props.lang === 'zh' ? '通义千问' : 'Tongyi Qwen',
    icon: ChatLineSquare,
    desc: props.lang === 'zh'
      ? '中文表达流畅，语义覆盖全面。'
      : 'Fluent Chinese output with strong semantic coverage.',
    tint: 'rgba(34, 197, 94, 0.15)',
  },
]);

const loadApiKeys = async () => {
  await initStorage();
  apiKeys.gemini = (await getSetting(SETTINGS_KEYS.apiKeyGemini)) || '';
  apiKeys.glm = (await getSetting(SETTINGS_KEYS.apiKeyGlm)) || '';
  apiKeys.qwen = (await getSetting(SETTINGS_KEYS.apiKeyQwen)) || '';
  dbPath.value = await getDbPath();
};

const persistApiKeys = async () => {
  await setSetting(SETTINGS_KEYS.apiKeyGemini, apiKeys.gemini || null);
  await setSetting(SETTINGS_KEYS.apiKeyGlm, apiKeys.glm || null);
  await setSetting(SETTINGS_KEYS.apiKeyQwen, apiKeys.qwen || null);
};

const updateEngine = (value: TranslationEngine) => {
  emit('update:engine', value);
};

const updateLang = (value: Language) => {
  emit('update:lang', value);
};

const triggerGlossaryImport = () => {
  glossaryInputRef.value?.click();
};

const handleGlossaryImport = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  importingGlossary.value = true;
  try {
    const result = await parseGlossaryWorkbook(file);
    await setGlossaryTerms(result.terms);
    emit('glossary-updated');
    const message = props.lang === 'zh'
      ? `已从「${result.sheetName}」导入 ${result.terms.length} 条术语，跳过 ${result.skippedRows} 行。`
      : `Imported ${result.terms.length} terms from "${result.sheetName}"; skipped ${result.skippedRows} rows.`;
    ElMessage.success(message);
  } catch (error) {
    console.error(error);
    ElMessage.error(props.lang === 'zh' ? '词根表导入失败，请确认 Excel 格式。' : 'Glossary import failed. Please check the Excel file.');
  } finally {
    importingGlossary.value = false;
    target.value = '';
  }
};

const handleClearGlossary = async () => {
  await clearGlossaryTerms();
  emit('glossary-updated');
  ElMessage.success(props.lang === 'zh' ? '词根表已清空' : 'Glossary cleared');
};

const buildDbNotice = (result: DbPathResult): { kind: 'warning' | 'success'; message: string } | null => {
  if (result.status === 'reused') return null;
  if (result.status === 'migrated') {
    return {
      kind: 'success',
      message: props.lang === 'zh' ? '数据库已完成版本升级。' : 'Database upgraded to the latest version.',
    };
  }
  const reasonMapZh: Record<string, string> = {
    missing_file: '文件不存在',
    schema_mismatch: '表结构不一致',
    corrupt: '数据库文件损坏',
  };
  const reasonMapEn: Record<string, string> = {
    missing_file: 'file missing',
    schema_mismatch: 'schema mismatch',
    corrupt: 'database file corrupted',
  };
  const reasonText = props.lang === 'zh'
    ? (reasonMapZh[result.reason || ''] || '未知原因')
    : (reasonMapEn[result.reason || ''] || 'unknown reason');
  if (props.lang === 'zh') {
    return { kind: 'warning', message: `由于${reasonText}原因，将重新覆盖/创建数据库文件` };
  }
  return { kind: 'warning', message: `Database will be recreated because ${reasonText}.` };
};

const chooseDbPath = async () => {
  if (!canChooseDb.value) return;
  const selection = await open({
    multiple: false,
    directory: true,
  });
  if (!selection) return;
  const directory = Array.isArray(selection) ? selection[0] : selection;
  if (!directory) return;
  const result = await setDbPath(directory);
  dbPath.value = result.path;
  const notice = buildDbNotice(result);
  if (notice) {
    if (notice.kind === 'warning') {
      ElMessage.warning(notice.message);
    } else {
      ElMessage.success(notice.message);
    }
  } else {
    ElMessage.success(props.lang === 'zh' ? '数据库已切换' : 'Database updated');
  }
  emit('db-changed');
};

onMounted(loadApiKeys);

watch(apiKeys, persistApiKeys, { deep: true });
</script>

<style scoped>
.settings-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.settings-view h2 {
  margin: 0 0 6px;
}

.section-block {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-head h3 {
  margin: 0 0 4px;
}

.engine-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.engine-card {
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: white;
  border-radius: 16px;
  padding: 16px;
  display: flex;
  gap: 12px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.engine-card.active {
  border-color: rgba(249, 115, 22, 0.4);
  box-shadow: 0 12px 28px rgba(249, 115, 22, 0.12);
}

.engine-icon {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-strong);
}

.engine-title {
  font-weight: 700;
  margin-bottom: 4px;
}

.engine-desc {
  font-size: 12px;
  color: var(--app-muted);
}

.db-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
}

.hidden-file {
  display: none;
}

.glossary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.glossary-count {
  font-weight: 700;
}

.glossary-hint {
  font-size: 12px;
  margin-top: 4px;
}

.glossary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.db-row :deep(.el-input__wrapper) {
  border-radius: 12px;
}

.key-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.key-row {
  display: grid;
  grid-template-columns: minmax(140px, 200px) minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}

.key-label {
  font-size: 12px;
  color: var(--app-muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.lang-toggle {
  display: flex;
  gap: 12px;
}

.enterprise {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .key-row {
    grid-template-columns: 1fr;
  }
}
</style>
