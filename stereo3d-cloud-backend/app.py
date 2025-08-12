
import os
from flask import Flask, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename
import numpy as np
from PIL import Image
from flask_cors import CORS

from utils import get_image_arr
from pre_process import get_region_map
from disparities import get_disparity_map
from triangulation import get_distance_map
from cloud_generation import get_points
from post_process import get_processed
from config import SCALE, SET, OFFSET

UPLOAD_FOLDER = './static/uploads'
RESULT_FOLDER = './static/results'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

app = Flask(__name__)
CORS(app)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['RESULT_FOLDER'] = RESULT_FOLDER

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(RESULT_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/upload', methods=['POST'])
def upload():
    if 'left' not in request.files or 'right' not in request.files:
        return jsonify({'error': 'Missing files'}), 400
    left_file = request.files['left']
    right_file = request.files['right']
    if not (left_file and allowed_file(left_file.filename) and right_file and allowed_file(right_file.filename)):
        return jsonify({'error': 'Invalid file type'}), 400

    left_filename = secure_filename('left.png')
    right_filename = secure_filename('right.png')
    left_path = os.path.join(app.config['UPLOAD_FOLDER'], left_filename)
    right_path = os.path.join(app.config['UPLOAD_FOLDER'], right_filename)
    left_file.save(left_path)
    right_file.save(right_path)

    # 读取图片为数组
    left_img = np.array(Image.open(left_path).resize((int(Image.open(left_path).width/SCALE), int(Image.open(left_path).height/SCALE))).convert('L'))
    right_img = np.array(Image.open(right_path).resize((int(Image.open(right_path).width/SCALE), int(Image.open(right_path).height/SCALE))).convert('L'))
    left_img_color = np.array(Image.open(left_path).resize((int(Image.open(left_path).width/SCALE), int(Image.open(left_path).height/SCALE))).convert('RGB'))

    # 处理流程
    disparity_map = get_disparity_map(left_img, right_img, OFFSET)
    distance_map = get_distance_map(disparity_map)
    processed_distance_map = get_processed(distance_map, left_img_color, iterations=3)
    points = get_points(processed_distance_map, left_img_color)

    # 保存点云
    cloud_filename = 'cloud.txt'
    cloud_path = os.path.join(app.config['RESULT_FOLDER'], cloud_filename)
    np.savetxt(cloud_path, points)

    # 保存深度图
    depth_img = (disparity_map - np.min(disparity_map)) / (np.ptp(disparity_map) + 1e-8) * 255
    depth_img = depth_img.astype(np.uint8)
    depth_filename = 'depth.png'
    depth_path = os.path.join(app.config['RESULT_FOLDER'], depth_filename)
    Image.fromarray(depth_img).save(depth_path)

    print(f"[DEBUG] cloud_path: {cloud_path}, depth_path: {depth_path}")
    # 检查文件是否存在
    print(f"[DEBUG] cloud exists: {os.path.exists(cloud_path)}, depth exists: {os.path.exists(depth_path)}")

    return jsonify({
        'cloud_url': f'/static/results/{cloud_filename}',
        'depth_url': f'/static/results/{depth_filename}'
    })

@app.route('/static/results/<path:filename>')
def serve_results(filename):
    return send_from_directory(app.config['RESULT_FOLDER'], filename)

@app.route('/static/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
