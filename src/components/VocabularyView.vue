<template>
  <div class="vocab-view">
    <header class="vocab-header">
      <div>
        <h2>{{ t.glossary }}</h2>
        <p class="text-muted">{{ t.glossarySub }}</p>
      </div>
      <div class="vocab-controls">
        <el-input v-model="search" :placeholder="t.searchPlaceholder" class="search-input">
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>
        <el-select v-model="sortOrder" class="sort-select">
          <el-option :label="t.recentFirst" value="newest" />
          <el-option :label="t.alphabetical" value="alphabetical" />
          <el-option :label="t.complexityHigh" value="complexity" />
          <el-option :label="t.proficiencyLow" value="proficiency" />
        </el-select>
      </div>
    </header>

    <section class="stats-grid">
      <div class="panel stat-card">
        <div class="stat-icon">{{ stats.total }}</div>
        <div>
          <div class="stat-label">{{ t.totalWords }}</div>
          <div class="stat-value">{{ stats.total }}</div>
        </div>
      </div>
      <div class="panel stat-card">
        <div class="stat-icon">{{ stats.avgComplexity }}</div>
        <div>
          <div class="stat-label">{{ t.avgComplexity }}</div>
          <div class="stat-value">{{ stats.avgComplexity }}/5.0</div>
        </div>
      </div>
      <div class="panel stat-card">
        <div class="stat-icon">{{ stats.avgProficiency }}%</div>
        <div>
          <div class="stat-label">{{ t.masteryProgress }}</div>
          <div class="stat-value">{{ stats.avgProficiency }}%</div>
        </div>
      </div>
    </section>

    <section class="tag-row">
      <el-button :type="!activeTag ? 'primary' : 'default'" plain @click="activeTag = null">
        {{ t.allTags }}
      </el-button>
      <el-button
        v-for="tag in allTags"
        :key="tag"
        :type="activeTag === tag ? 'primary' : 'default'"
        plain
        @click="activeTag = tag"
      >
        {{ tag }}
      </el-button>
    </section>

    <div v-if="filteredVocab.length === 0" class="panel empty-card">
      <el-empty :description="t.noWords" />
      <p class="text-muted">{{ t.noWordsSub }}</p>
    </div>

    <section v-else class="card-grid">
      <div v-for="word in filteredVocab" :key="word.word" class="panel word-card">
        <div class="card-top">
          <div>
            <h3>{{ word.word }}</h3>
            <div class="phonetic">
              <span>{{ word.phonetic }}</span>
              <el-button circle size="small" @click="speakWord(word.word, props.engine)">
                <el-icon><Microphone /></el-icon>
              </el-button>
            </div>
          </div>
          <div class="card-actions">
            <el-rate :model-value="word.complexity" disabled :max="5" class="rate" />
            <el-button text type="danger" @click="removeWord(word.word)">
              <el-icon><Delete /></el-icon>
            </el-button>
          </div>
        </div>

        <div class="translation">{{ word.translation }}</div>

        <div class="word-form-grid">
          <span v-if="word.partOfSpeech">{{ t.partOfSpeech }}: {{ word.partOfSpeech }}</span>
          <span>{{ t.lemma }}: {{ word.lemma || word.word }}</span>
          <span v-if="word.tense">{{ t.tense }}: {{ word.tense }}</span>
          <span v-if="word.grammaticalNumber">{{ t.grammaticalNumber }}: {{ word.grammaticalNumber }}</span>
        </div>
        <div v-if="word.morphology" class="morphology-note text-muted">
          {{ word.morphology }}
        </div>

        <div class="proficiency">
          <div class="proficiency-label">
            <span>{{ t.proficiency }}</span>
            <span>{{ word.proficiency }}/5</span>
          </div>
          <div class="proficiency-bar">
            <button
              v-for="level in 5"
              :key="level"
              type="button"
              :class="{ active: level <= word.proficiency }"
              @click="updateProficiencyLevel(word.word, level)"
            ></button>
          </div>
        </div>

        <div class="tag-list">
          <el-tag v-for="tag in word.tags" :key="tag" size="small" effect="plain">
            {{ tag }}
          </el-tag>
        </div>

        <div class="timestamp text-muted">
          {{ t.addedOn }} {{ formatDate(word.savedAt) }}
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Delete, Microphone, Search } from '@element-plus/icons-vue';
import { speakWord } from '@/services/geminiService';
import { i18n, Language, TranslationEngine, WordDetail } from '@/types';

const props = defineProps<{
  vocabulary: WordDetail[];
  lang: Language;
  engine: TranslationEngine;
}>();

const emit = defineEmits<{
  (event: 'remove-word', value: string): void;
  (event: 'update-proficiency', word: string, level: number): void;
}>();

const search = ref('');
const sortOrder = ref<'newest' | 'alphabetical' | 'complexity' | 'proficiency'>('newest');
const activeTag = ref<string | null>(null);

const t = computed(() => i18n[props.lang]);

const stats = computed(() => {
  const total = props.vocabulary.length;
  const avgComplexity = total > 0
    ? (props.vocabulary.reduce((acc, curr) => acc + curr.complexity, 0) / total).toFixed(1)
    : '0';
  const avgProficiency = total > 0
    ? ((props.vocabulary.reduce((acc, curr) => acc + curr.proficiency, 0) / (total * 5)) * 100).toFixed(0)
    : '0';
  return { total, avgComplexity, avgProficiency };
});

const allTags = computed(() => {
  const tags = new Set<string>();
  props.vocabulary.forEach((v) => v.tags?.forEach((tag) => tags.add(tag)));
  return Array.from(tags);
});

const filteredVocab = computed(() => {
  const searchLower = search.value.toLowerCase();
  let result = props.vocabulary.filter((v) => {
    const matchesText = v.word.toLowerCase().includes(searchLower) || v.translation.includes(search.value);
    const matchesTag = !activeTag.value || v.tags?.includes(activeTag.value);
    return matchesText && matchesTag;
  });

  if (sortOrder.value === 'alphabetical') {
    result = [...result].sort((a, b) => a.word.localeCompare(b.word));
  } else if (sortOrder.value === 'complexity') {
    result = [...result].sort((a, b) => b.complexity - a.complexity);
  } else if (sortOrder.value === 'proficiency') {
    result = [...result].sort((a, b) => a.proficiency - b.proficiency);
  } else {
    result = [...result].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  return result;
});

const removeWord = (word: string) => {
  emit('remove-word', word);
};

const updateProficiencyLevel = (word: string, level: number) => {
  emit('update-proficiency', word, level);
};

const formatDate = (timestamp?: number) => {
  if (!timestamp) return '-';
  return new Date(timestamp).toLocaleDateString();
};
</script>

<style scoped>
.vocab-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.vocab-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.vocab-header h2 {
  margin: 0 0 4px;
}

.vocab-controls {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.search-input {
  min-width: 220px;
}

.sort-select {
  min-width: 160px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: rgba(249, 115, 22, 0.15);
  color: var(--accent-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.stat-label {
  font-size: 12px;
  color: var(--app-muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
}

.tag-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.empty-card {
  padding: 32px;
  text-align: center;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.word-card {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.word-card h3 {
  margin: 0 0 4px;
  font-size: 20px;
}

.phonetic {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--app-muted);
}

.card-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.rate :deep(.el-rate__icon) {
  font-size: 14px;
}

.translation {
  font-size: 16px;
  font-weight: 600;
}

.word-form-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.word-form-grid span {
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.05);
  color: var(--app-muted);
  font-size: 12px;
}

.morphology-note {
  font-size: 12px;
  line-height: 1.5;
}

.proficiency {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.proficiency-label {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--app-muted);
  text-transform: uppercase;
}

.proficiency-bar {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
}

.proficiency-bar button {
  height: 6px;
  border-radius: 999px;
  border: none;
  background: rgba(15, 23, 42, 0.12);
  cursor: pointer;
}

.proficiency-bar button.active {
  background: var(--accent-secondary);
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.timestamp {
  font-size: 12px;
}
</style>
