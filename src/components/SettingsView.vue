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
import { ChatLineSquare, Cpu, MagicStick } from '@element-plus/icons-vue';
import { i18n, Language, TranslationEngine } from '@/types';
import { open } from '@tauri-apps/api/dialog';
import { SETTINGS_KEYS, getDbPath, getSetting, initStorage, isTauriApp, setDbPath, setSetting } from '@/services/storage';

const props = defineProps<{
  engine: TranslationEngine;
  lang: Language;
}>();

const emit = defineEmits<{
  (event: 'update:engine', value: TranslationEngine): void;
  (event: 'update:lang', value: Language): void;
  (event: 'db-changed'): void;
}>();

const apiKeys = reactive({
  gemini: '',
  glm: '',
  qwen: '',
});
const dbPath = ref<string | null>(null);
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

const chooseDbPath = async () => {
  if (!canChooseDb.value) return;
  const selection = await open({
    multiple: false,
    directory: false,
    filters: [{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }],
  });
  if (!selection) return;
  const file = Array.isArray(selection) ? selection[0] : selection;
  if (!file) return;
  await setDbPath(file);
  dbPath.value = await getDbPath();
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
