# Stereo3D-Cloud

本项目为基于双目图像的三维点云重建与可视化系统，包含后端点云生成与前端 Web 交互可视化两部分。

## 项目简介

- **后端**（stereo3d-cloud-backend）：基于 Python，负责从双目图片生成深度图和三维点云（支持颜色），并提供 RESTful API。
- **前端**（stereo3d-cloud-web）：基于 React + Three.js，支持点云文件上传、三维点云交互浏览、点大小/颜色/导出等功能。
- 支持多种点云格式（xyz/rgb），可导出点云数据。
- 参考与部分实现思路来源于 [jamohile/stereoscopic-point-clouds](https://github.com/jamohile/stereoscopic-point-clouds)。

## 目录结构

```
.
├── stereo3d-cloud-backend/   # Python后端，点云生成与API
│   ├── app.py                # Flask主入口
│   ├── cloud_generation.py   # 点云生成核心逻辑
│   ├── ...                   # 其它处理模块
│   └── static/               # 静态资源与结果
│       └── results/          # 生成的点云/深度图
├── stereo3d-cloud-web/       # React前端，点云可视化
│   ├── src/                  # 前端源码
│   │   ├── App.jsx           # 主页面
│   │   ├── PointCloudViewer.jsx # 点云可视化组件
│   │   └── ...
│   └── public/               # 前端静态资源
└── ...
```

## 使用方法

### 1. 后端启动

1. 进入 `stereo3d-cloud-backend` 目录，安装依赖：
   ```bash
   pip install -r requirements.txt
   ```
2. 启动 Flask 服务：
   ```bash
   python app.py
   ```
3. 后端默认监听 `http://localhost:5000`，支持图片上传、点云/深度图生成与下载。

### 2. 前端启动

1. 请先在官网下载并安装 [Node.js](https://nodejs.org/)（建议 LTS 版本，安装后自带 npm）。
2. 进入 `stereo3d-cloud-web` 目录，安装依赖：
   ```bash
   npm install
   ```
3. 启动开发服务器：
   ```bash
   npm run dev
   ```
4. 前端默认监听 `http://localhost:5173`，可通过浏览器访问。

### 3. 使用流程

1. 打开前端页面，上传左右两张图片，点击“开始生成”。
2. 后端处理后，前端会显示深度图和点云预览。
3. 可交互旋转、缩放、切换点大小/颜色、导出点云数据。

## 参考与致谢

本项目参考并部分借鉴了 [jamohile/stereoscopic-point-clouds](https://github.com/jamohile/stereoscopic-point-clouds) 的设计与实现。

---

如有问题或建议，欢迎 issue 或 PR！
