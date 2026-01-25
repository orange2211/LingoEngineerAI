# LingoEngineer AI 🚀

[English](#english) | [中文](#chinese)

---

<a name="english"></a>

## 🌐 Overview
**LingoEngineer AI** is a professional communication and learning hub designed specifically for software engineers interacting with global clients. It integrates **Gemini / GLM / Qwen** for context-aware translations and deep technical term analysis, and ships as a **Tauri desktop client** with local SQLite storage.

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
- **Desktop Client**: Tauri (Rust)
- **Storage**: SQLite (local, auto-initialized)
- **Icons**: Element Plus Icons
- **AI Engine**: Gemini / GLM / Qwen
- **Assets**: Local fonts and styles (no runtime CDN)

---

<a name="chinese"></a>

## 🌐 项目简介
**LingoEngineer AI** 是专为需要与海外客户沟通的软件工程师设计的专业翻译与学习平台。它集成 **Gemini / GLM / 通义千问** 提供上下文感知的技术翻译与术语分析，并提供 **Tauri 桌面客户端** + 本地 SQLite 存储。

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
- **桌面客户端**: Tauri (Rust)
- **本地存储**: SQLite（自动建表）
- **图标库**: Element Plus Icons
- **AI 引擎**: Gemini / GLM / 通义千问
- **静态资源**: 本地字体与样式（运行时不依赖外链 CDN）

## 🚀 Getting Started / 快速开始

1. **Install**: `npm install`
2. **Environment**: Configure API keys in `.env.local` or in the Settings screen.
3. **Web Dev**: `npm run dev` then open `http://localhost:3000`
4. **Desktop Dev**: `npm run tauri:dev`
5. **Desktop Build**: `npm run tauri:build`
6. **SQLite**: Choose a local `.db/.sqlite` file on the login screen or in Settings. The app auto-initializes tables and rebuilds missing tables.
7. **Fonts**: Place local font files under `public/fonts/` (see `public/fonts/README.md`) to avoid runtime CDN loading.

### Cross-platform packaging
- **macOS (Apple Silicon)**: `npm run tauri:build`
- **Windows**: build on a Windows machine or CI with MSVC; run `npm run tauri:build:win`

## 📘 Documentation
- 功能设计文档：`docs/功能设计文档.md`

## 📄 License
MIT License - Developed for the modern engineer.
