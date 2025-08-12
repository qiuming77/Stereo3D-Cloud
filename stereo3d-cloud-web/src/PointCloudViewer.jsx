import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three-stdlib'

// colmap风格的交互参数
const CAMERA_FAR = 10000;
const CAMERA_NEAR = 0.1;
const CAMERA_FOV = 60;
const INIT_DIST = 400;

export default function PointCloudViewer({ cloudUrl }) {
  const mountRef = useRef(null)
  const fileInputRef = useRef(null)
  const app = useRef(null)
  
  // 新增状态管理
  const [pointSize, setPointSize] = useState(8)
  const [colorMode, setColorMode] = useState('original')
  const [uniformColor, setUniformColor] = useState('#ffffff')
  const [pointCount, setPointCount] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [originalData, setOriginalData] = useState([])
  const [showControls, setShowControls] = useState(false)

  // 初始化 Three.js 场景
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    // --- 初始化 Three.js 场景 ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);

    const camera = new THREE.PerspectiveCamera(
      CAMERA_FOV,
      currentMount.clientWidth / currentMount.clientHeight,
      CAMERA_NEAR,
      CAMERA_FAR
    );
    camera.position.set(0, 0, INIT_DIST);

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: false,
      preserveDrawingBuffer: true // 改为true以支持导出图片
    });
    renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    renderer.setClearColor(0x1a1a2e, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    currentMount.appendChild(renderer.domElement);

    console.log('🖼️ Canvas 容器尺寸:', currentMount.clientWidth, 'x', currentMount.clientHeight);

    // OrbitControls 交互增强
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.minDistance = 10;
    controls.maxDistance = CAMERA_FAR / 2;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 1.2;
    controls.panSpeed = 0.8;

    // 支持双击重置视角
    renderer.domElement.addEventListener('dblclick', () => {
      controls.reset();
    });

    // 键盘快捷键
    const handleKeyPress = (event) => {
      if (event.key === 'd' || event.key === 'D') {
        console.log('🔍 调试信息:')
        console.log('相机位置:', camera.position)
        console.log('控制器目标:', controls.target)
        console.log('场景对象数量:', scene.children.length)
        const pointCloudObj = scene.getObjectByName('pointCloud')
        if (pointCloudObj) {
          console.log('点云对象存在, 顶点数:', pointCloudObj.geometry.attributes.position.count)
        } else {
          console.log('❌ 点云对象不存在')
        }
      } else if (event.key === 'r' || event.key === 'R') {
        resetCamera();
      } else if (event.key === 'c' || event.key === 'C') {
        // 按 C 键切换控制面板
        setShowControls(prev => !prev);
      }
    }
    
    window.addEventListener('keydown', handleKeyPress)

    // 将核心对象存入 ref
    app.current = { scene, camera, renderer, controls };

    // --- 动画循环 ---
    let animationFrameId;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };
    animate();

    // --- 响应式调整画布大小 ---
    const handleResize = () => {
      camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    // --- 清理函数 ---
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyPress);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (currentMount && renderer.domElement) {
        currentMount.removeChild(renderer.domElement);
      }
      renderer.dispose();
      controls.dispose();
    };
  }, []);

  // 解析点云数据函数
  const parsePointCloud = (content) => {
    const lines = content.trim().split('\n')
    const points = []

    lines.forEach(line => {
      const parts = line.trim().split(/\s+/)
      if (parts.length >= 3) {
        const x = parseFloat(parts[0])
        const y = parseFloat(parts[1])
        const z = parseFloat(parts[2])
        
        // 支持带颜色的点云格式
        let r = 255, g = 255, b = 255
        if (parts.length >= 6) {
          r = parseFloat(parts[3])
          g = parseFloat(parts[4])
          b = parseFloat(parts[5])
        }

        if (!isNaN(x) && !isNaN(y) && !isNaN(z) && isFinite(x) && isFinite(y) && isFinite(z)) {
          points.push({ x, y, z, r, g, b })
        }
      }
    })

    if (points.length > 0) {
      setOriginalData(points)
      createPointCloud(points)
      setPointCount(points.length)
    } else {
      showError('点云数据解析失败，没有有效点')
    }
  }

  // 创建点云函数
  const createPointCloud = (points) => {
    if (!app.current) return

    const { scene } = app.current

    // 清理旧的点云
    const oldCloud = scene.getObjectByName('pointCloud')
    if (oldCloud) {
      scene.remove(oldCloud)
      oldCloud.geometry.dispose()
      oldCloud.material.dispose()
    }

    // 清理旧的坐标轴
    const oldAxes = scene.getObjectByName('AxesHelper')
    if (oldAxes) {
      scene.remove(oldAxes)
    }

    // 清理错误提示
    clearError()

    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(points.length * 3)
    const colors = new Float32Array(points.length * 3)

    // 计算包围盒中心
    const bbox = calculateBoundingBox(points)
    const center = {
      x: (bbox.min.x + bbox.max.x) / 2,
      y: (bbox.min.y + bbox.max.y) / 2,
      z: (bbox.min.z + bbox.max.z) / 2
    }

    // 平移所有点，使点云中心在坐标原点
    points.forEach((point, i) => {
      positions[i * 3] = point.x - center.x
      positions[i * 3 + 1] = point.y - center.y
      positions[i * 3 + 2] = point.z - center.z
    })

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    // 应用颜色
    updatePointColors(geometry, points, bbox)

    // 创建材质
    const material = new THREE.PointsMaterial({
      size: pointSize,
      vertexColors: true,
      sizeAttenuation: true
    })

    // 创建点云对象
    const pointCloud = new THREE.Points(geometry, material)
    pointCloud.name = 'pointCloud'
    scene.add(pointCloud)

    // 添加坐标轴辅助线
    const axesHelper = new THREE.AxesHelper(20)
    axesHelper.name = 'AxesHelper'
    scene.add(axesHelper)

    // 调整相机位置
    adjustCamera(pointCloud)

    console.log('✅ 点云渲染完成, 点数:', points.length)
  }

  // 归一化坐标
  const normalizeCoord = (value, min, max, range = 100) => {
    if (max === min) return range / 2
    return ((value - min) / (max - min)) * range
  }

  // 计算边界框
  const calculateBoundingBox = (points) => {
    const bbox = {
      min: { x: Infinity, y: Infinity, z: Infinity },
      max: { x: -Infinity, y: -Infinity, z: -Infinity }
    }

    points.forEach(point => {
      bbox.min.x = Math.min(bbox.min.x, point.x)
      bbox.min.y = Math.min(bbox.min.y, point.y)
      bbox.min.z = Math.min(bbox.min.z, point.z)
      bbox.max.x = Math.max(bbox.max.x, point.x)
      bbox.max.y = Math.max(bbox.max.y, point.y)
      bbox.max.z = Math.max(bbox.max.z, point.z)
    })

    return bbox
  }

  // 更新点颜色
  const updatePointColors = (geometry, points, bbox) => {
    const colors = new Float32Array(points.length * 3)

    points.forEach((point, i) => {
      let color = new THREE.Color()

      switch (colorMode) {
        case 'original':
          color.setRGB(point.r / 255, point.g / 255, point.b / 255)
          break
        case 'height':
          const heightRatio = (point.y - bbox.min.y) / (bbox.max.y - bbox.min.y)
          color.setHSL(0.7 * (1 - heightRatio), 1, 0.5)
          break
        case 'distance':
          const distance = Math.sqrt(point.x * point.x + point.y * point.y + point.z * point.z)
          const maxDistance = Math.sqrt(bbox.max.x * bbox.max.x + bbox.max.y * bbox.max.y + bbox.max.z * bbox.max.z)
          const distanceRatio = distance / maxDistance
          color.setHSL(0.3 * (1 - distanceRatio), 1, 0.5)
          break
        case 'uniform':
          color.set(uniformColor)
          break
        default:
          color.setRGB(1, 1, 1)
      }

      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    })

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }

  // 调整相机位置
  const adjustCamera = (pointCloud) => {
    if (!app.current) return

    const { camera, controls } = app.current
    const boundingBox = new THREE.Box3().setFromObject(pointCloud)
    const center = boundingBox.getCenter(new THREE.Vector3())
    const size = boundingBox.getSize(new THREE.Vector3())
    const maxDim = Math.max(size.x, size.y, size.z)
    const fov = camera.fov * (Math.PI / 180)
    let cameraZ = Math.abs(maxDim / Math.sin(fov / 2)) * 1.5

    camera.position.set(center.x, center.y, center.z + cameraZ)
    camera.lookAt(center)
    controls.target.copy(center)
    controls.update()
  }

  // 重置相机
  const resetCamera = () => {
    if (originalData.length > 0 && app.current) {
      const pointCloud = app.current.scene.getObjectByName('pointCloud')
      if (pointCloud) {
        adjustCamera(pointCloud)
      }
    }
  }

  // 显示错误信息
  const showError = (message) => {
    clearError()
    const container = document.createElement('div')
    container.className = 'error-container'
    container.style.cssText = `
      position: absolute; top: 50%; left: 50%; 
      transform: translate(-50%, -50%); color: #fff; 
      font-size: 1.2em; background: rgba(0,0,0,0.6); 
      padding: 16px 32px; border-radius: 8px; z-index: 1000;
    `
    container.innerText = message
    mountRef.current?.appendChild(container)
  }

  // 清理错误信息
  const clearError = () => {
    const existingContainer = mountRef.current?.querySelector('.error-container')
    if (existingContainer) {
      existingContainer.remove()
    }
  }

  // 处理文件上传
  const handleFileSelect = (event) => {
    const file = event.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target.result
      parsePointCloud(content)
    }
    reader.readAsText(file)
  }

  // 导出点云数据为txt文件
  const exportPointCloud = () => {
    if (!originalData || originalData.length === 0) return;
    // 导出格式：x y z r g b（与输入一致）
    const lines = originalData.map(pt =>
      [pt.x, pt.y, pt.z, pt.r, pt.g, pt.b].join(' ')
    ).join('\n');
    const blob = new Blob([lines], { type: 'text/plain' });
    const link = document.createElement('a');
    link.download = 'pointcloud.txt';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // 切换全屏
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      mountRef.current?.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }

  // 处理点大小变化
  useEffect(() => {
    if (app.current) {
      const pointCloud = app.current.scene.getObjectByName('pointCloud')
      if (pointCloud) {
        pointCloud.material.size = pointSize
      }
    }
  }, [pointSize])

  // 处理颜色模式变化
  useEffect(() => {
    if (originalData.length > 0) {
      createPointCloud(originalData)
    }
  }, [colorMode, uniformColor])

  // 处理动画状态变化
  useEffect(() => {
    if (app.current && isAnimating) {
      const pointCloud = app.current.scene.getObjectByName('pointCloud')
      if (pointCloud) {
        let animationId
        const animate = () => {
          if (isAnimating) {
            pointCloud.rotation.y += 0.01
            animationId = requestAnimationFrame(animate)
          }
        }
        animate()
        
        return () => {
          if (animationId) {
            cancelAnimationFrame(animationId)
          }
        }
      }
    }
  }, [isAnimating])

  // 加载点云URL (保持原有功能)
  useEffect(() => {
    if (!cloudUrl || !app.current) return

    clearError()
    console.log('开始加载点云数据:', cloudUrl)

    fetch(cloudUrl)
      .then(res => {
        console.log('fetch响应状态:', res.status)
        return res.text()
      })
      .then(data => {
        console.log('获取到数据长度:', data.length)
        parsePointCloud(data)
      })
      .catch(error => {
        console.error('加载点云数据失败:', error)
        showError('点云数据加载失败: ' + error.message)
      })
  }, [cloudUrl])

  console.log('PointCloudViewer mounted', cloudUrl)

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 主画布容器 */}
      <div 
        ref={mountRef} 
        style={{ 
          width: '100%', 
          height: '100%', 
          position: 'relative',
          overflow: 'hidden',
          background: '#1a1a2e'
        }} 
      />

      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.ply,.pcd"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />

      {/* 控制面板切换按钮 */}
      <button
        onClick={() => setShowControls(!showControls)}
        style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          background: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          border: 'none',
          borderRadius: '5px',
          padding: '8px 12px',
          cursor: 'pointer',
          fontSize: '12px',
          zIndex: 1001
        }}
      >
        {showControls ? '隐藏控制' : '显示控制'}
      </button>

      {/* 控制面板 */}
      {showControls && (
        <div style={{
          position: 'absolute',
          top: '50px',
          left: '10px',
          background: 'rgba(0, 0, 0, 0.8)',
          padding: '15px',
          borderRadius: '8px',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          minWidth: '200px',
          maxWidth: '250px',
          zIndex: 1000,
          color: 'white',
          fontSize: '12px'
        }}>
          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px' }}>点云控制</h4>
          
          {/* 文件上传 */}
          <div style={{ marginBottom: '10px' }}>
            <button
              onClick={() => fileInputRef.current?.click()}
              style={{
                width: '100%',
                padding: '6px',
                border: 'none',
                borderRadius: '4px',
                background: 'linear-gradient(45deg, #36d1dc 0%, #5b86e5 100%)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '12px'
              }}
            >
              加载文件
            </button>
          </div>

          {/* 点大小控制 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ display: 'block', marginBottom: '3px' }}>
              点大小: {pointSize}
            </label>
            <input
              type="range"
              min="1"
              max="20"
              step="1"
              value={pointSize}
              onChange={(e) => setPointSize(parseFloat(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          {/* 颜色模式 */}
          <div style={{ marginBottom: '10px' }}>
            <label style={{ display: 'block', marginBottom: '3px' }}>颜色模式:</label>
            <select
              value={colorMode}
              onChange={(e) => setColorMode(e.target.value)}
              style={{
                width: '100%',
                padding: '4px',
                border: 'none',
                borderRadius: '3px',
                background: 'rgba(255, 255, 255, 0.1)',
                color: 'white',
                fontSize: '12px'
              }}
            >
              <option value="original">原始颜色</option>
              <option value="height">高度着色</option>
              <option value="distance">距离着色</option>
              <option value="uniform">统一颜色</option>
            </select>
          </div>

          {/* 统一颜色选择器 */}
          {colorMode === 'uniform' && (
            <div style={{ marginBottom: '10px' }}>
              <label style={{ display: 'block', marginBottom: '3px' }}>颜色:</label>
              <input
                type="color"
                value={uniformColor}
                onChange={(e) => setUniformColor(e.target.value)}
                style={{
                  width: '100%',
                  height: '30px',
                  border: 'none',
                  borderRadius: '3px',
                  cursor: 'pointer'
                }}
              />
            </div>
          )}

          {/* 按钮组 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px', marginBottom: '5px' }}>
            <button
              onClick={resetCamera}
              style={{
                padding: '6px',
                border: 'none',
                borderRadius: '4px',
                background: 'linear-gradient(45deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '11px'
              }}
            >
              重置
            </button>
            <button
              onClick={() => setIsAnimating(!isAnimating)}
              style={{
                padding: '6px',
                border: 'none',
                borderRadius: '4px',
                background: 'linear-gradient(45deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '11px'
              }}
            >
              {isAnimating ? '停止' : '旋转'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
            <button
              onClick={exportPointCloud}
              style={{
                padding: '6px',
                border: 'none',
                borderRadius: '4px',
                background: 'linear-gradient(45deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '11px'
              }}
            >
              导出点云
            </button>
            <button
              onClick={toggleFullscreen}
              style={{
                padding: '6px',
                border: 'none',
                borderRadius: '4px',
                background: 'linear-gradient(45deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '11px'
              }}
            >
              全屏
            </button>
          </div>

          {/* 信息显示 */}
          <div style={{ marginTop: '10px', fontSize: '11px', color: '#ccc' }}>
            <div>点数: {pointCount.toLocaleString()}</div>
            <div style={{ marginTop: '5px' }}>
              <div>• 左键: 旋转</div>
              <div>• 右键: 平移</div>
              <div>• 滚轮: 缩放</div>
              <div>• C键: 切换控制面板</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}