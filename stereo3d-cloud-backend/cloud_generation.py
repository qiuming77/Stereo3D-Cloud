import math
import numpy as np

from config import SCALE, OFFSET, THRESHOLD_DISTANCE_OUTLIER


def get_points(distances, image_arr):
    points = []
    valid_coords = []
    
    # 第一次遍历：收集有效坐标
    for row in range(OFFSET, distances.shape[0] - OFFSET): 
        for col in range(OFFSET, distances.shape[1] - OFFSET):
            [r, g, b] = image_arr[row, col]
            [X, Y, Z] = distances[row, col]

            # Filter out weird math overflows and points marked as deleted by denoiser.
            if Z is None:
                continue
            if math.isnan(X) or math.isnan(Y) or math.isnan(Z):
                continue
            if abs(X) > THRESHOLD_DISTANCE_OUTLIER:
                continue
            if abs(Y) > THRESHOLD_DISTANCE_OUTLIER:
                continue
            if abs(Z) > THRESHOLD_DISTANCE_OUTLIER:
                continue

            valid_coords.append([X, Y, Z])
            points.append([X, Y, Z, r, g, b])
    
    # 不做归一化，直接返回原始点云
    return points

