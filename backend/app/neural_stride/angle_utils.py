"""Angle calculation and smoothing utilities."""

import math
from collections import deque

def calculate_angle(a, b, c):
    """
    Calculate angle between three points (a-b-c).
    
    Args:
        a: Tuple (x, y) - first point
        b: Tuple (x, y) - middle point (vertex)
        c: Tuple (x, y) - third point
    
    Returns:
        Angle in degrees (0-180)
    """
    radians = math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(a[1] - b[1], a[0] - b[0])
    angle = math.degrees(abs(radians))
    if angle > 180.0:
        angle = 360.0 - angle
    return angle

class SingleSmoother:
    """Simple moving average smoother for single values."""
    
    def __init__(self, buffer_size=5):
        self.buffer = deque(maxlen=buffer_size)
    
    def update(self, value):
        self.buffer.append(value)
    
    def get_smoothed(self):
        if not self.buffer:
            return 0.0
        return sum(self.buffer) / len(self.buffer)
    
    def reset(self):
        self.buffer.clear()