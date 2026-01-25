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
        <h3>{{ t.lang }}</h3>
        <p class="text-muted">{{ t.langSub }}</p>
      </div>
      <div class="lang-toggle">
        <el-button :type="lang === 'en' ? 'primary' : 'default'" @click="updateLang('en')">English</el-button>
        <el-button :type="lang === 'zh' ? 'primary' : 'default'" @click="updateLang('zh')">中文</el-button>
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
import { computed } from 'vue';
import { CollectionTag, Cpu, DataLine, MagicStick } from '@element-plus/icons-vue';
import { i18n, Language, TranslationEngine } from '@/types';

const props = defineProps<{
  engine: TranslationEngine;
  lang: Language;
}>();

const emit = defineEmits<{
  (event: 'update:engine', value: TranslationEngine): void;
  (event: 'update:lang', value: Language): void;
}>();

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
    id: 'google' as TranslationEngine,
    name: 'Google Translate',
    icon: Cpu,
    desc: props.lang === 'zh'
      ? '强调术语精准与技术文档的可读性。'
      : 'Precise terminology with clear technical phrasing.',
    tint: 'rgba(14, 165, 233, 0.15)',
  },
  {
    id: 'baidu' as TranslationEngine,
    name: 'Baidu Fanyi',
    icon: DataLine,
    desc: props.lang === 'zh'
      ? '偏中文自然表达，符合本地工程师习惯。'
      : 'Natural Chinese output for local engineering usage.',
    tint: 'rgba(34, 197, 94, 0.15)',
  },
  {
    id: 'youdao' as TranslationEngine,
    name: 'Youdao Dictionary',
    icon: CollectionTag,
    desc: props.lang === 'zh'
      ? '词典式细粒度释义，适合学习场景。'
      : 'Dictionary-grade explanations for deep learning.',
    tint: 'rgba(148, 163, 184, 0.2)',
  },
]);

const updateEngine = (value: TranslationEngine) => {
  emit('update:engine', value);
};

const updateLang = (value: Language) => {
  emit('update:lang', value);
};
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
</style>
