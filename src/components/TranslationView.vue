<template>
  <div class="translation-view">
    <div class="view-header">
      <div>
        <h2>{{ t.translate }}</h2>
        <p class="text-muted">Context-aware technical translation.</p>
      </div>
      <div class="header-actions">
        <div class="domain-switcher">
          <span class="domain-label">{{ t.translationDomain }}</span>
          <el-segmented v-model="domainModel" :options="domainOptions" size="small" />
        </div>
        <span class="badge">{{ engine.toUpperCase() }}</span>
      </div>
    </div>

    <div class="panel-grid">
      <section class="panel panel-accent">
        <div class="panel-top">
          <span class="panel-title">{{ t.source }}</span>
          <el-button text type="primary" class="panel-icon" @click="clear">
            <el-icon><RefreshRight /></el-icon>
            {{ t.clear }}
          </el-button>
        </div>
        <el-input
          v-model="inputModel"
          type="textarea"
          :placeholder="'...'"
          :rows="10"
          class="input-area"
        />
        <div class="panel-footer">
          <span class="text-muted">{{ t.chars }}: {{ inputModel.length }}</span>
          <el-button type="primary" :loading="loading" :disabled="!inputModel.trim()" @click="handleTranslate">
            <el-icon><MagicStick /></el-icon>
            {{ t.translateBtn }}
          </el-button>
        </div>
        <div v-if="matchedGlossaryTerms.length" class="glossary-hit-row">
          <span class="glossary-hit-label">{{ t.glossaryMatches }}</span>
          <el-tag v-for="term in matchedGlossaryTerms" :key="`${term.zh}-${term.en}`" size="small" effect="plain">
            {{ term.en }} = {{ term.zh }}
          </el-tag>
        </div>
      </section>

      <section class="panel">
        <div class="panel-top">
          <span class="panel-title">{{ t.translateBtn }}</span>
          <el-button text type="primary" class="panel-icon" :disabled="!result" @click="copyResult">
            <el-icon><CopyDocument /></el-icon>
            {{ copyLabel }}
          </el-button>
        </div>
        <div class="result-area scroll-y">
          <el-empty v-if="!result" :description="t.result" />
          <p v-else class="result-text">{{ result.translatedText }}</p>
        </div>
      </section>
    </div>

    <div class="detail-grid">
      <section class="panel word-panel">
        <div class="panel-top">
          <span class="panel-title">{{ t.detectedWords }}</span>
          <span v-if="isLookingUp" class="loader"></span>
        </div>
        <el-input v-model="lookupQuery" :placeholder="t.lookupPlaceholder" class="lookup-input" @keyup.enter="handleManualLookup">
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
          <template #append>
            <el-button type="primary" :disabled="!lookupQuery.trim()" @click="handleManualLookup">
              {{ lookupLabel }}
            </el-button>
          </template>
        </el-input>
        <div class="word-list scroll-y">
          <button
            v-for="word in result?.words || []"
            :key="word.word"
            class="word-chip"
            :class="{ active: selectedWord?.word === word.word }"
            type="button"
            @click="selectWord(word)"
          >
            <div class="word-name">{{ word.word }}</div>
            <div class="word-phonetic">{{ word.phonetic }}</div>
          </button>
          <div v-if="!result?.words?.length" class="word-empty text-muted">
            {{ t.lookupPlaceholder }}
          </div>
        </div>
      </section>

      <section class="panel detail-panel">
        <div v-if="selectedWord" class="detail-content">
          <div class="detail-top">
            <div>
              <h3>{{ selectedWord.word }}</h3>
              <div class="detail-phonetic">
                <span>{{ selectedWord.phonetic }}</span>
                <el-button circle size="small" @click="speakWord(selectedWord.word, props.engine)">
                  <el-icon><Microphone /></el-icon>
                </el-button>
              </div>
            </div>
            <el-button type="primary" @click="saveWord(selectedWord)">
              <el-icon><CirclePlus /></el-icon>
              {{ t.collect }}
            </el-button>
          </div>

          <div class="detail-block">
            <div class="detail-label">{{ t.chineseTrans }}</div>
            <div class="detail-value">{{ selectedWord.translation }}</div>
          </div>
          <div class="morphology-grid">
            <div class="morphology-item">
              <span>{{ t.partOfSpeech }}</span>
              <strong>{{ selectedWord.partOfSpeech || '-' }}</strong>
            </div>
            <div class="morphology-item">
              <span>{{ t.lemma }}</span>
              <strong>{{ selectedWord.lemma || selectedWord.word }}</strong>
            </div>
            <div class="morphology-item">
              <span>{{ t.tense }}</span>
              <strong>{{ selectedWord.tense || '-' }}</strong>
            </div>
            <div class="morphology-item">
              <span>{{ t.grammaticalNumber }}</span>
              <strong>{{ selectedWord.grammaticalNumber || '-' }}</strong>
            </div>
          </div>
          <div v-if="selectedWord.morphology" class="detail-block">
            <div class="detail-label">{{ t.morphology }}</div>
            <div class="detail-value text-muted">{{ selectedWord.morphology }}</div>
          </div>
          <div class="detail-block">
            <div class="detail-label">{{ t.definition }}</div>
            <div class="detail-value text-muted">{{ selectedWord.definition }}</div>
          </div>
          <div class="detail-example">
            <span>{{ t.example }}</span>
            “{{ selectedWord.example }}”
          </div>
          <div class="detail-tags">
            <el-tag v-for="tag in selectedWord.tags" :key="tag" size="small" effect="plain">
              {{ tag }}
            </el-tag>
          </div>
        </div>
        <el-empty v-else :description="t.wordAnalysis" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { CirclePlus, CopyDocument, MagicStick, Microphone, RefreshRight, Search } from '@element-plus/icons-vue';
import { analyzeSingleWord, speakWord, translateText } from '@/services/geminiService';
import { findGlossaryMatches } from '@/services/glossaryService';
import { GlossaryTerm, i18n, Language, TranslationDomain, TranslationEngine, TranslationResult, WordDetail } from '@/types';

const props = defineProps<{
  engine: TranslationEngine;
  translationDomain: TranslationDomain;
  lang: Language;
  inputText: string;
  result: TranslationResult | null;
  selectedWord: WordDetail | null;
  glossaryTerms: GlossaryTerm[];
}>();

const emit = defineEmits<{
  (event: 'update:inputText', value: string): void;
  (event: 'update:translationDomain', value: TranslationDomain): void;
  (event: 'update:result', value: TranslationResult | null): void;
  (event: 'update:selectedWord', value: WordDetail | null): void;
  (event: 'save-word', value: WordDetail): void;
}>();

const loading = ref(false);
const lookupQuery = ref('');
const isLookingUp = ref(false);

const t = computed(() => i18n[props.lang]);
const copyLabel = computed(() => (props.lang === 'zh' ? '复制' : 'Copy'));
const lookupLabel = computed(() => (props.lang === 'zh' ? '查词' : 'Lookup'));
const matchedGlossaryTerms = computed(() => findGlossaryMatches(props.inputText, props.glossaryTerms, 12));
const domainOptions = computed(() => [
  { label: t.value.bankingDomain, value: 'banking' },
  { label: t.value.generalDomain, value: 'general' },
]);

const inputModel = computed({
  get: () => props.inputText,
  set: (value: string) => emit('update:inputText', value),
});

const domainModel = computed({
  get: () => props.translationDomain,
  set: (value: TranslationDomain) => emit('update:translationDomain', value),
});

const handleTranslate = async () => {
  if (!props.inputText.trim()) return;
  loading.value = true;
  try {
    const glossaryMatches = findGlossaryMatches(props.inputText, props.glossaryTerms);
    const res = await translateText(props.inputText, props.engine, props.translationDomain, glossaryMatches);
    emit('update:result', res);
    if (res.words && res.words.length > 0) {
      emit('update:selectedWord', res.words[0]);
    }
  } catch (error) {
    console.error(error);
    ElMessage.error(props.lang === 'zh' ? '翻译失败，请稍后重试。' : 'Translation failed.');
  } finally {
    loading.value = false;
  }
};

const handleManualLookup = async () => {
  if (!lookupQuery.value.trim()) return;
  isLookingUp.value = true;
  try {
    const wordDetail = await analyzeSingleWord(lookupQuery.value, props.engine);
    if (wordDetail) {
      const updatedWords = props.result?.words ? [...props.result.words] : [];
      if (!updatedWords.find((w) => w.word.toLowerCase() === wordDetail.word.toLowerCase())) {
        updatedWords.unshift(wordDetail);
      }
      emit('update:result', props.result ? { ...props.result, words: updatedWords } : {
        translatedText: '',
        detectedLanguage: 'en',
        words: updatedWords,
      });
      emit('update:selectedWord', wordDetail);
      lookupQuery.value = '';
    }
  } catch (error) {
    console.error(error);
  } finally {
    isLookingUp.value = false;
  }
};

const selectWord = (word: WordDetail) => {
  emit('update:selectedWord', word);
};

const clear = () => {
  emit('update:inputText', '');
  emit('update:result', null);
  emit('update:selectedWord', null);
};

const saveWord = (word: WordDetail) => {
  emit('save-word', word);
};

const copyResult = async () => {
  if (!props.result?.translatedText) return;
  await navigator.clipboard.writeText(props.result.translatedText);
  ElMessage.success(props.lang === 'zh' ? '已复制' : 'Copied');
};
</script>

<style scoped>
.translation-view {
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100%;
}

.view-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

.domain-switcher {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
}

.domain-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--app-muted);
  white-space: nowrap;
}

.view-header h2 {
  margin: 0 0 6px;
  font-size: 22px;
}

.panel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.panel-grid .panel,
.detail-grid .panel {
  padding: 18px;
}

.panel-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--app-muted);
}

.panel-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.panel-icon {
  font-size: 12px;
}

.input-area :deep(textarea) {
  font-size: 15px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.85);
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.glossary-hit-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}

.glossary-hit-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--app-muted);
}

.result-area {
  min-height: 220px;
}

.result-text {
  font-size: 16px;
  line-height: 1.7;
  margin: 0;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(220px, 0.9fr) minmax(300px, 1.4fr);
  gap: 16px;
}

.word-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lookup-input :deep(.el-input__wrapper) {
  border-radius: 12px;
}

.word-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 6px;
}

.word-chip {
  border: 1px solid transparent;
  background: rgba(15, 23, 42, 0.04);
  border-radius: 14px;
  padding: 10px 12px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.word-chip.active,
.word-chip:hover {
  border-color: rgba(249, 115, 22, 0.3);
  background: rgba(249, 115, 22, 0.12);
}

.word-name {
  font-weight: 600;
}

.word-phonetic {
  font-size: 12px;
  color: var(--app-muted);
}

.word-empty {
  text-align: center;
  padding: 24px 0;
  font-size: 12px;
}

.detail-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.detail-content h3 {
  margin: 0 0 6px;
  font-size: 26px;
}

.detail-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.detail-phonetic {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--app-muted);
}

.detail-block {
  margin-bottom: 16px;
}

.morphology-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}

.morphology-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.04);
}

.morphology-item span {
  font-size: 11px;
  color: var(--app-muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.morphology-item strong {
  font-size: 13px;
  color: var(--app-text);
}

.detail-label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--app-muted);
  margin-bottom: 6px;
}

.detail-value {
  font-size: 15px;
  line-height: 1.6;
}

.detail-example {
  background: rgba(249, 115, 22, 0.08);
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 14px;
  margin-bottom: 12px;
}

.detail-example span {
  display: block;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  margin-bottom: 6px;
  color: var(--accent-strong);
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.loader {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(249, 115, 22, 0.3);
  border-top-color: var(--accent-strong);
  animation: spin 0.8s linear infinite;
}

@media (max-width: 960px) {
  .view-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .header-actions {
    justify-content: flex-start;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
</style>
