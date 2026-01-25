<template>
  <div class="image-view">
    <header class="image-header">
      <div>
        <h2>{{ t.techVisual }}</h2>
        <p class="text-muted">{{ t.techVisualSub }}</p>
      </div>
    </header>

    <div class="image-grid">
      <section class="panel control-panel">
        <div class="panel-top">
          <span class="panel-title">{{ t.config }}</span>
        </div>
        <el-input
          v-model="prompt"
          type="textarea"
          :rows="6"
          :placeholder="t.promptPlaceholder"
        />

        <div class="uploader">
          <input ref="fileInputRef" type="file" accept="image/*" class="file-input" @change="handleFileUpload" />
          <el-button v-if="!originalImage" @click="triggerUpload">
            <el-icon><UploadFilled /></el-icon>
            {{ t.uploadBase }}
          </el-button>
          <div v-else class="upload-actions">
            <el-button @click="triggerUpload">{{ t.changeImage }}</el-button>
            <el-button text @click="resetAll">
              <el-icon><RefreshRight /></el-icon>
            </el-button>
          </div>
        </div>

        <el-button
          type="primary"
          :loading="loading"
          :disabled="!originalImage || !prompt"
          class="action-button"
          @click="handleEdit"
        >
          <el-icon><MagicStick /></el-icon>
          {{ t.genTrans }}
        </el-button>
      </section>

      <section class="panel output-panel">
        <div v-if="!originalImage" class="empty-hint">
          <el-icon><Picture /></el-icon>
          <p>{{ t.clickGen }}</p>
        </div>
        <div v-else class="image-pair">
          <div class="image-card">
            <div class="image-title">Original</div>
            <div class="image-frame">
              <img :src="originalImage" alt="Original" />
            </div>
          </div>
          <div class="image-card">
            <div class="image-title">Transformed</div>
            <div class="image-frame">
              <div v-if="loading" class="loading">
                <span class="loader"></span>
                <p>{{ t.rendering }}</p>
              </div>
              <img v-else-if="editedImage" :src="editedImage" alt="Edited" />
              <p v-else class="text-muted">{{ t.clickGen }}</p>
            </div>
          </div>
        </div>

        <div v-if="editedImage && !loading" class="download">
          <el-button type="primary" plain @click="downloadImage">
            <el-icon><Download /></el-icon>
            {{ t.download }}
          </el-button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Download, MagicStick, Picture, RefreshRight, UploadFilled } from '@element-plus/icons-vue';
import { editImageWithPrompt } from '@/services/geminiService';
import { i18n, Language } from '@/types';

const props = defineProps<{ lang: Language }>();
const t = computed(() => i18n[props.lang]);

const originalImage = ref<string | null>(null);
const editedImage = ref<string | null>(null);
const prompt = ref('');
const loading = ref(false);
const mimeType = ref('image/png');
const fileInputRef = ref<HTMLInputElement | null>(null);

const triggerUpload = () => {
  fileInputRef.value?.click();
};

const resetAll = () => {
  originalImage.value = null;
  editedImage.value = null;
  prompt.value = '';
};

const handleFileUpload = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  mimeType.value = file.type;
  const reader = new FileReader();
  reader.onloadend = () => {
    originalImage.value = reader.result as string;
    editedImage.value = null;
  };
  reader.readAsDataURL(file);
};

const handleEdit = async () => {
  if (!originalImage.value || !prompt.value) return;
  loading.value = true;
  try {
    const base64 = originalImage.value.split(',')[1];
    const result = await editImageWithPrompt(base64, prompt.value, mimeType.value);
    editedImage.value = result;
  } catch (error) {
    console.error(error);
  } finally {
    loading.value = false;
  }
};

const downloadImage = () => {
  if (!editedImage.value) return;
  const link = document.createElement('a');
  link.href = editedImage.value;
  link.download = 'technical-image.png';
  link.click();
};
</script>

<style scoped>
.image-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.image-header h2 {
  margin: 0 0 6px;
}

.image-grid {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) minmax(320px, 2fr);
  gap: 16px;
}

.control-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--app-muted);
}

.uploader {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.file-input {
  display: none;
}

.upload-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.action-button {
  width: 100%;
}

.output-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 360px;
}

.empty-hint {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--app-muted);
  gap: 8px;
}

.image-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.image-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.image-title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--app-muted);
  text-align: center;
}

.image-frame {
  background: rgba(15, 23, 42, 0.05);
  border-radius: 16px;
  padding: 12px;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.image-frame img {
  max-width: 100%;
  max-height: 220px;
  border-radius: 12px;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.loader {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 3px solid rgba(249, 115, 22, 0.2);
  border-top-color: var(--accent-strong);
  animation: spin 1s linear infinite;
}

.download {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 960px) {
  .image-grid {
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
