# LingoEngineer AI 🚀

[English](#english) | [中文](#chinese)

---

<a name="english"></a>

## 🌐 Overview
**LingoEngineer AI** is a professional communication and learning hub designed specifically for software engineers interacting with global clients. It leverages the **Google Gemini 3 API** to provide context-aware translations and deep technical term analysis.

### 🌟 Key Features
- **Persistent Translation Experience**: Optimized state management ensures that your translation inputs and results are never lost when switching between app views (Translation, Vocabulary, Settings).
- **Advanced Vocabulary Management**:
    - **Multi-dimensional Tracking**: Track terms by **Complexity** (1-5 stars) and **Proficiency** (1-5 levels).
    - **Smart Tagging**: Automatic and manual tagging (e.g., *Technical*, *Dining*, *Management*, *Travel*).
    - **Visual Stats**: Real-time dashboard showing total word count, average complexity, and mastery progress.
- **AI-Powered Technical Visualization**: Edit architecture diagrams or technical screenshots using natural language instructions (powered by Gemini 2.5 Flash Image).
- **Quick Lookup**: Beyond auto-detection, manually look up any technical term to get instant phonetic, definition, and code-related examples.
- **Bilingual Interface**: Seamlessly switch between English and Chinese.

### 🛠️ Tech Stack
- **Frontend**: Vue 3, TypeScript, Element Plus
- **Icons**: Element Plus Icons
- **AI Engine**: Google Generative AI (Gemini 3 Pro & Flash)
- **State Management**: Composition API + LocalStorage persistence
- **Assets**: Local fonts and styles (no runtime CDN)

---

<a name="chinese"></a>

## 🌐 项目简介
**LingoEngineer AI** 是专为需要与海外客户沟通的软件工程师设计的专业翻译与学习平台。它利用 **Google Gemini 3 API** 提供具备上下文意识的技术翻译和深度的技术词汇分析。

### 🌟 核心功能
- **持久化翻译体验**：通过优化的状态管理逻辑（State Lifting），确保在不同功能模块（翻译、生词本、设置）之间切换时，翻译内容和结果永不丢失。
- **深度生词管理系统**：
    - **多维度追踪**：支持按 **复杂度**（1-5星）和 **熟练度**（1-5阶）追踪单词。
    - **智能标签**：支持自动识别与手动设置标签（如：*技术*、*餐饮*、*管理*、*旅游* 等）。
    - **可视化统计**：实时仪表盘显示单词总量、平均难度及掌握进度。
- **AI 技术绘图编辑**：使用自然语言指令修改架构图、流程图或技术截图（基于 Gemini 2.5 Flash Image）。
- **实时手动查词**：除了自动检测，还支持手动输入单词，实时获取音标、中英双语释义及技术相关的代码例句。
- **全界面双语支持**：一键切换中英文界面。

### 🛠️ 技术架构
- **前端框架**: Vue 3, TypeScript, Element Plus
- **图标库**: Element Plus Icons
- **AI 引擎**: Google Generative AI (Gemini 3 Pro & Flash)
- **状态管理**: Composition API 配合 LocalStorage 持久化存储
- **静态资源**: 本地字体与样式（运行时不依赖外链 CDN）

## 🚀 Getting Started / 快速开始

1. **Environment**: Set `VITE_API_KEY` (or `API_KEY`/`GEMINI_API_KEY` for compatibility) with a valid Google Gemini API Key.
2. **Persistence**: The app automatically saves your vocabulary and language preferences to the browser's LocalStorage.
3. **Lookup**: Use the "Quick Lookup" in the translation view to analyze specific terms AI might have missed.
4. **Fonts**: Place local font files under `public/fonts/` (see `public/fonts/README.md`) to avoid runtime CDN loading.

## 📘 Documentation
- 功能设计文档：`docs/功能设计文档.md`

## 📄 License
MIT License - Developed for the modern engineer.
