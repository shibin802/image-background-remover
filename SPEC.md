# Image Background Remover

## 概述与愿景

一款极简的在线图片去背景工具，用户拖拽或上传图片，即时获得透明背景版本。追求"零摩擦"——不需要注册、不需要付费（免费配额内）、不需要等待，即传即得。

## 技术栈

- **框架：** Next.js 15 (App Router)
- **部署：** Cloudflare Pages
- **API：** Remove.bg（免费 50 张/月）
- **图片处理：** 全程内存流，不落盘
- **样式：** Tailwind CSS + 简洁 UI

## 核心流程

1. 用户上传图片（拖拽 or 点击）
2. 前端预览原图
3. 点击"移除背景"按钮
4. 调用 `/api/remove-bg` → Remove.bg API
5. 返回结果，前端展示透明背景图
6. 用户下载结果

## 页面

### 首页 `/`
- 全屏拖拽上传区
- 简洁标题 + 副标题
- 上传后显示原图预览 + "移除背景"按钮
- 处理完成后显示结果图 + 下载按钮
- 无需任何账户登录

## API 设计

### `POST /api/remove-bg`
**请求：** `multipart/form-data`，字段 `image`（图片文件）

**响应：**
- 成功：`image/png` 直接返回透明背景图
- 失败：`{ error: string }`

**限制：**
- 单文件最大 10MB
- 支持 JPEG/PNG/WEBP

## 安全

- 请求频率限制（同一 IP 最多 10 次/分钟）
- 不存储任何图片
- CORS 限制为同源

## 依赖

```json
{
  "next": "^15",
  "react": "^19",
  "tailwindcss": "^4"
}
```
