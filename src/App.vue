<template>
  <el-config-provider :locale="locale">
    <div v-if="!isLoggedIn" class="auth-layout">
      <div class="auth-backdrop">
        <div class="auth-orb orb-sun"></div>
        <div class="auth-orb orb-sea"></div>
      </div>
      <div class="auth-card panel soft-shadow">
        <div class="auth-logo">
          <el-icon><ChatLineSquare /></el-icon>
        </div>
        <h1 class="auth-title">
          LingoEngineer <span>AI</span>
        </h1>
        <p class="auth-subtitle">{{ t.loginSub }}</p>
        <div class="auth-actions">
          <el-button type="primary" size="large" class="auth-button" @click="handleLogin">
            {{ t.enterWorkspace }}
            <el-icon><ArrowRight /></el-icon>
          </el-button>
          <div v-if="canChooseDb" class="auth-db">
            <div class="auth-db-label">{{ lang === 'zh' ? '本地数据库' : 'Local Database' }}</div>
            <div class="auth-db-row">
              <el-input :model-value="dbPathLabel" readonly class="auth-db-input" />
              <el-button plain size="small" @click="chooseDbPath">
                {{ lang === 'zh' ? '选择' : 'Browse' }}
              </el-button>
            </div>
          </div>
          <button class="auth-link" type="button" @click="toggleLanguage">
            {{ lang === 'en' ? '切换至 中文' : 'Switch to English' }}
          </button>
        </div>
        <div class="auth-footnote">
          <span class="badge">{{ t.secureConnection }}</span>
          <div class="version-text">v{{ appVersion }}</div>
        </div>
      </div>
    </div>

    <div v-else class="app-shell">
      <aside class="side-nav panel">
        <div class="brand-block">
          <div class="brand-icon">
            <el-icon><ChatLineSquare /></el-icon>
          </div>
          <div class="brand-text">
            <div class="brand-title">LingoEngineer</div>
            <div class="brand-subtitle">{{ t.account }}</div>
          </div>
        </div>

        <div class="nav-group">
          <button
            v-for="item in navItems"
            :key="item.id"
            class="nav-item"
            :class="{ active: activeView === item.id }"
            type="button"
            @click="activeView = item.id"
          >
            <span class="nav-icon">
              <el-icon><component :is="item.icon" /></el-icon>
            </span>
            <span class="nav-label">{{ item.label }}</span>
          </button>
        </div>

        <div class="nav-footer">
          <button class="nav-ghost" type="button" @click="toggleLanguage">
            <el-icon><Compass /></el-icon>
            <span>{{ lang === 'en' ? 'English' : '中文' }}</span>
          </button>
          <button class="nav-ghost danger" type="button" @click="showLogoutConfirm = true">
            <el-icon><SwitchButton /></el-icon>
            <span>{{ t.logout }}</span>
          </button>
        </div>
        <div class="nav-version">v{{ appVersion }}</div>
      </aside>

      <main class="main-content">
        <header class="content-header">
          <div>
            <div class="header-title">{{ headerTitle }}</div>
            <div class="header-subtitle text-muted">{{ headerSubtitle }}</div>
          </div>
          <div class="header-meta">
            <span class="badge">{{ engineLabel }}</span>
            <span class="badge">{{ lang === 'en' ? 'EN' : '中文' }}</span>
          </div>
        </header>

        <section class="content-body panel">
          <TranslationView
            v-if="activeView === 'translate'"
            v-model:inputText="transInput"
            v-model:translationDomain="translationDomain"
            v-model:result="transResult"
            v-model:selectedWord="transSelectedWord"
            :engine="engine"
            :lang="lang"
            :glossary-terms="glossaryTerms"
            @save-word="addToVocabulary"
          />
          <VocabularyView
            v-else-if="activeView === 'vocabulary'"
            :vocabulary="vocabulary"
            :lang="lang"
            :engine="engine"
            @remove-word="removeFromVocabulary"
            @update-proficiency="updateProficiency"
          />
          <ImageEditorView v-else-if="activeView === 'image-editor'" :lang="lang" />
          <SettingsView
            v-else
            :engine="engine"
            :lang="lang"
            :glossary-terms="glossaryTerms"
            @db-changed="loadFromStorage"
            @glossary-updated="loadGlossaryTerms"
            @update:engine="engine = $event"
            @update:lang="lang = $event"
          />
        </section>
      </main>

      <nav class="mobile-nav">
        <button
          v-for="item in navItems"
          :key="item.id"
          class="mobile-tab"
          :class="{ active: activeView === item.id }"
          type="button"
          @click="activeView = item.id"
        >
          <el-icon><component :is="item.icon" /></el-icon>
        </button>
        <button class="mobile-tab danger" type="button" @click="showLogoutConfirm = true">
          <el-icon><SwitchButton /></el-icon>
        </button>
      </nav>
    </div>

    <el-dialog v-model="showLogoutConfirm" width="360px" :show-close="false" class="logout-dialog">
      <template #header>
        <div class="dialog-title">{{ t.logoutConfirmTitle }}</div>
      </template>
      <p class="dialog-subtitle">{{ t.logoutConfirmSub }}</p>
      <template #footer>
        <el-button @click="showLogoutConfirm = false">{{ t.cancel }}</el-button>
        <el-button type="danger" @click="handleLogout">{{ t.confirm }}</el-button>
      </template>
    </el-dialog>
  </el-config-provider>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { open } from '@tauri-apps/api/dialog';
import {
  ArrowRight,
  Compass,
  Picture,
  Setting,
  SwitchButton,
  CollectionTag,
  ChatLineSquare,
} from '@element-plus/icons-vue';
import en from 'element-plus/es/locale/lang/en';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import TranslationView from './components/TranslationView.vue';
import VocabularyView from './components/VocabularyView.vue';
import ImageEditorView from './components/ImageEditorView.vue';
import SettingsView from './components/SettingsView.vue';
import { GlossaryTerm, i18n, Language, TranslationDomain, TranslationEngine, TranslationResult, ViewState, WordDetail } from './types';
import {
  SETTINGS_KEYS,
  clearAll,
  getDbPath,
  getSetting,
  getVocabulary,
  initStorage,
  isTauriApp,
  setDbPath,
  setSetting,
  setVocabulary,
} from './services/storage';
import { getGlossaryTerms } from './services/glossaryService';
import type { DbPathResult } from './services/storage';

const isLoggedIn = ref<boolean>(false);
const activeView = ref<ViewState>('translate');
const vocabulary = ref<WordDetail[]>([]);
const glossaryTerms = ref<GlossaryTerm[]>([]);
const engine = ref<TranslationEngine>('gemini');
const translationDomain = ref<TranslationDomain>('banking');
const lang = ref<Language>('en');

const transInput = ref('');
const transResult = ref<TranslationResult | null>(null);
const transSelectedWord = ref<WordDetail | null>(null);
const showLogoutConfirm = ref(false);
const storageReady = ref(false);
const dbPath = ref<string | null>(null);

const t = computed(() => i18n[lang.value]);
const appVersion = __APP_VERSION__ || '1.0.1-beta';
const dbPathLabel = computed(() => dbPath.value || (lang.value === 'zh' ? '默认应用目录' : 'Default app data'));
const canChooseDb = computed(() => isTauriApp());
const locale = computed(() => (lang.value === 'zh' ? zhCn : en));

const navItems = computed(() => [
  { id: 'translate', label: t.value.translate, icon: ChatLineSquare },
  { id: 'vocabulary', label: t.value.vocabulary, icon: CollectionTag },
  { id: 'image-editor', label: t.value.imageEdit, icon: Picture },
  { id: 'settings', label: t.value.settings, icon: Setting },
]);

const headerSubtitle = computed(() => {
  switch (activeView.value) {
    case 'vocabulary':
      return t.value.glossarySub;
    case 'image-editor':
      return t.value.techVisualSub;
    case 'settings':
      return t.value.accountSub;
    default:
      return lang.value === 'zh' ? '面向技术协作的上下文翻译。' : 'Context-aware technical translation.';
  }
});

const headerTitle = computed(() => {
  switch (activeView.value) {
    case 'vocabulary':
      return t.value.vocabulary;
    case 'image-editor':
      return t.value.imageEdit;
    case 'settings':
      return t.value.settings;
    default:
      return t.value.translate;
  }
});

const engineLabel = computed(() => {
  switch (engine.value) {
    case 'glm':
      return 'GLM-4.7';
    case 'qwen':
      return 'Tongyi Qwen';
    default:
      return 'Gemini Pro';
  }
});

const buildDbNotice = (result: DbPathResult): { kind: 'warning' | 'success'; message: string } | null => {
  if (result.status === 'reused') return null;
  if (result.status === 'migrated') {
    return {
      kind: 'success',
      message: lang.value === 'zh' ? '数据库已完成版本升级。' : 'Database upgraded to the latest version.',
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
  const reasonText = lang.value === 'zh'
    ? (reasonMapZh[result.reason || ''] || '未知原因')
    : (reasonMapEn[result.reason || ''] || 'unknown reason');
  if (lang.value === 'zh') {
    return { kind: 'warning', message: `由于${reasonText}原因，将重新覆盖/创建数据库文件` };
  }
  return { kind: 'warning', message: `Database will be recreated because ${reasonText}.` };
};

const toggleLanguage = () => {
  lang.value = lang.value === 'en' ? 'zh' : 'en';
};

const loadFromStorage = async () => {
  await initStorage();
  const [storedEngine, storedDomain, storedLang, storedLoggedIn, storedDbPath] = await Promise.all([
    getSetting(SETTINGS_KEYS.engine),
    getSetting(SETTINGS_KEYS.translationDomain),
    getSetting(SETTINGS_KEYS.lang),
    getSetting(SETTINGS_KEYS.loggedIn),
    getDbPath(),
  ]);
  if (storedEngine === 'gemini' || storedEngine === 'glm' || storedEngine === 'qwen') {
    engine.value = storedEngine;
  }
  if (storedDomain === 'banking' || storedDomain === 'general') {
    translationDomain.value = storedDomain;
  }
  if (storedLang === 'en' || storedLang === 'zh') {
    lang.value = storedLang;
  }
  if (storedLoggedIn) {
    isLoggedIn.value = storedLoggedIn === 'true';
  }
  dbPath.value = storedDbPath;
  vocabulary.value = await getVocabulary();
  glossaryTerms.value = await getGlossaryTerms();
  storageReady.value = true;
};

const chooseDbPath = async () => {
  if (!canChooseDb.value) {
    ElMessage.warning(lang.value === 'zh' ? '仅桌面客户端可修改数据库路径。' : 'Database path can only be changed in the desktop app.');
    return;
  }
  const selection = await open({
    multiple: false,
    directory: true,
  });
  if (!selection) return;
  const directory = Array.isArray(selection) ? selection[0] : selection;
  if (!directory) return;
  const result = await setDbPath(directory);
  await loadFromStorage();
  const notice = buildDbNotice(result);
  if (notice) {
    if (notice.kind === 'warning') {
      ElMessage.warning(notice.message);
    } else {
      ElMessage.success(notice.message);
    }
  } else {
    ElMessage.success(lang.value === 'zh' ? '数据库已切换' : 'Database updated');
  }
};

const loadGlossaryTerms = async () => {
  glossaryTerms.value = await getGlossaryTerms();
};

onMounted(loadFromStorage);

watch(vocabulary, (value) => {
  if (!storageReady.value) return;
  setVocabulary(value);
}, { deep: true });

watch(lang, (value) => {
  if (!storageReady.value) return;
  setSetting(SETTINGS_KEYS.lang, value);
});

watch(engine, (value) => {
  if (!storageReady.value) return;
  setSetting(SETTINGS_KEYS.engine, value);
});

watch(translationDomain, (value) => {
  if (!storageReady.value) return;
  setSetting(SETTINGS_KEYS.translationDomain, value);
});

watch(isLoggedIn, (value) => {
  if (!storageReady.value) return;
  setSetting(SETTINGS_KEYS.loggedIn, value.toString());
});

const addToVocabulary = (word: WordDetail) => {
  if (!vocabulary.value.find((v) => v.word.toLowerCase() === word.word.toLowerCase())) {
    vocabulary.value.push({ ...word, savedAt: Date.now() });
    ElMessage.success(lang.value === 'zh' ? '已加入生词本' : 'Saved to vocabulary');
  }
};

const removeFromVocabulary = (wordStr: string) => {
  vocabulary.value = vocabulary.value.filter((v) => v.word !== wordStr);
};

const updateProficiency = (wordStr: string, level: number) => {
  vocabulary.value = vocabulary.value.map((v) => (v.word === wordStr ? { ...v, proficiency: level } : v));
};

const handleLogout = async () => {
  await clearAll();
  vocabulary.value = [];
  glossaryTerms.value = [];
  transInput.value = '';
  transResult.value = null;
  transSelectedWord.value = null;
  lang.value = 'en';
  engine.value = 'gemini';
  translationDomain.value = 'banking';
  isLoggedIn.value = false;
  activeView.value = 'translate';
  showLogoutConfirm.value = false;
};

const handleLogin = () => {
  isLoggedIn.value = true;
};
</script>

<style scoped>
.auth-layout {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
}

.auth-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.auth-orb {
  position: absolute;
  border-radius: 999px;
  filter: blur(0);
  opacity: 0.65;
  animation: float 10s ease-in-out infinite;
}

.orb-sun {
  width: 320px;
  height: 320px;
  top: 8%;
  left: 8%;
  background: radial-gradient(circle, rgba(249, 115, 22, 0.4) 0%, transparent 70%);
}

.orb-sea {
  width: 380px;
  height: 380px;
  bottom: 10%;
  right: 10%;
  background: radial-gradient(circle, rgba(20, 184, 166, 0.35) 0%, transparent 70%);
  animation-delay: 2s;
}

.auth-card {
  position: relative;
  z-index: 1;
  max-width: 440px;
  width: 100%;
  padding: 40px 36px;
  text-align: center;
}

.auth-logo {
  width: 72px;
  height: 72px;
  margin: 0 auto 24px;
  border-radius: 24px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
}

.auth-title {
  margin: 0 0 8px;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.auth-title span {
  color: var(--accent-strong);
}

.auth-subtitle {
  margin: 0 0 28px;
  color: var(--app-muted);
  font-size: 15px;
  line-height: 1.6;
}

.auth-actions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-db {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: left;
}

.auth-db-label {
  font-size: 12px;
  color: var(--app-muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.auth-db-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
}

.auth-db-input :deep(.el-input__wrapper) {
  border-radius: 12px;
}

.auth-button {
  width: 100%;
  justify-content: center;
  gap: 8px;
  font-weight: 600;
}

.auth-link {
  background: none;
  border: none;
  color: var(--app-muted);
  font-size: 13px;
  cursor: pointer;
}

.auth-footnote {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
}

.side-nav {
  width: 260px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.brand-block {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-icon {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: rgba(249, 115, 22, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-strong);
  font-size: 24px;
}

.brand-title {
  font-weight: 700;
  font-size: 18px;
}

.brand-subtitle {
  font-size: 12px;
  color: var(--app-muted);
  margin-top: 2px;
}

.nav-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-weight: 600;
  color: var(--app-muted);
  transition: all 0.2s ease;
}

.nav-item.active,
.nav-item:hover {
  background: rgba(249, 115, 22, 0.1);
  border-color: rgba(249, 115, 22, 0.25);
  color: var(--accent-strong);
}

.nav-icon {
  width: 32px;
  height: 32px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.05);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-footer {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.nav-version {
  margin-top: 14px;
  font-size: 11px;
  color: var(--app-muted);
  text-align: center;
}

.version-text {
  font-size: 11px;
  color: var(--app-muted);
}

.nav-ghost {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: white;
  cursor: pointer;
  font-weight: 600;
}

.nav-ghost.danger {
  color: var(--danger);
  border-color: rgba(239, 68, 68, 0.2);
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 28px;
  gap: 20px;
  overflow-y: auto;
}

.content-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.header-title {
  font-size: 20px;
  font-weight: 700;
}

.header-subtitle {
  font-size: 13px;
  margin-top: 4px;
}

.header-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.content-body {
  flex: 1;
  padding: 24px;
  overflow: hidden;
}

.mobile-tab {
  border: none;
  background: transparent;
  padding: 10px;
  border-radius: 12px;
  font-size: 18px;
  color: var(--app-muted);
}

.mobile-tab.active {
  background: rgba(249, 115, 22, 0.16);
  color: var(--accent-strong);
}

.mobile-tab.danger {
  color: var(--danger);
}

.dialog-title {
  font-weight: 700;
  font-size: 16px;
}

.dialog-subtitle {
  margin: 8px 0 0;
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.6;
}

@media (max-width: 980px) {
  .side-nav {
    display: none;
  }

  .main-content {
    padding: 20px 16px 90px;
  }

  .content-body {
    padding: 18px;
  }
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(12px);
  }
}
</style>
