# Stereo3D-Cloud

A 3D point cloud reconstruction and visualization system based on binocular (stereo) images, including a Python backend for point cloud generation and a React-based web frontend for interactive visualization.

## Project Overview

- **Backend** (`stereo3d-cloud-backend`): Python-based, generates depth maps and colored 3D point clouds from stereo images, provides a RESTful API.
- **Frontend** (`stereo3d-cloud-web`): React + Three.js, supports point cloud file upload, interactive 3D visualization, point size/color adjustment, and point cloud export.
- Supports multiple point cloud formats (xyz/rgb), and point cloud data export.
- Partially inspired by and referencing [jamohile/stereoscopic-point-clouds](https://github.com/jamohile/stereoscopic-point-clouds).

## Directory Structure

```
.
├── stereo3d-cloud-backend/   # Python backend for point cloud generation & API
│   ├── app.py                # Flask main entry
│   ├── cloud_generation.py   # Core point cloud logic
│   ├── ...                   # Other modules
│   └── static/               # Static resources & results
│       └── results/          # Generated point clouds/depth maps
├── stereo3d-cloud-web/       # React frontend for visualization
│   ├── src/                  # Frontend source code
│   │   ├── App.jsx           # Main page
│   │   ├── PointCloudViewer.jsx # Point cloud viewer component
│   │   └── ...
│   └── public/               # Frontend static assets
└── ...
```

## Getting Started

### 1. Backend Setup

1. Enter the `stereo3d-cloud-backend` directory and install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Start the Flask server:
   ```bash
   python app.py
   ```
3. The backend listens on `http://localhost:5000` by default, supporting image upload and point cloud/depth map generation.

### 2. Frontend Setup

1. Please install [Node.js](https://nodejs.org/) (LTS recommended, includes npm).
2. Enter the `stereo3d-cloud-web` directory and install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. The frontend runs at `http://localhost:5173` by default.

### 3. Usage

1. Open the frontend page, upload left and right images, and click "Start Generation".
2. After backend processing, the frontend will display the depth map and point cloud preview.
3. You can interactively rotate, zoom, change point size/color, and export point cloud data.

## Reference & Credits

This project is inspired by and partially based on [jamohile/stereoscopic-point-clouds](https://github.com/jamohile/stereoscopic-point-clouds).

---

Feel free to open issues or pull requests for questions and suggestions!
