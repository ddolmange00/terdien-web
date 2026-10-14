# 경위도 ↔ UTM(WGS84) 변환(크뤼거 급수, 1 mm 수준) + 지형 격자 좌표 — 외부 패키지 없이 numpy 만.
import numpy as np

A = 6378137.0
F = 1 / 298.257223563
K0 = 0.9996
_n = F / (2 - F)
_A = A / (1 + _n) * (1 + _n ** 2 / 4 + _n ** 4 / 64)
_al = [_n / 2 - 2 * _n ** 2 / 3 + 5 * _n ** 3 / 16, 13 * _n ** 2 / 48 - 3 * _n ** 3 / 5, 61 * _n ** 3 / 240]


def ll2utm(lat, lon, zone):
    lat = np.radians(np.asarray(lat, float)); lon = np.radians(np.asarray(lon, float))
    lon0 = np.radians(zone * 6 - 183)
    e2 = F * (2 - F); e = np.sqrt(e2)
    t = np.sinh(np.arctanh(np.sin(lat)) - e * np.arctanh(e * np.sin(lat)))
    xi_ = np.arctan2(t, np.cos(lon - lon0))
    eta_ = np.arctanh(np.sin(lon - lon0) / np.sqrt(1 + t * t))
    xi, eta = xi_.copy(), eta_.copy()
    for j, a in enumerate(_al, 1):
        xi += a * np.sin(2 * j * xi_) * np.cosh(2 * j * eta_)
        eta += a * np.cos(2 * j * xi_) * np.sinh(2 * j * eta_)
    return 500000 + K0 * _A * eta, K0 * _A * xi


class Grid:
    """지형 구역: 중심 경위도 + 동서·남북 폭(m). 국소 평면(등장방형) 좌표: x = 동쪽 +, z = 남쪽 +(three.js 와 같은 방향)."""
    def __init__(self, lat0, lon0, w, h):
        self.lat0, self.lon0, self.w, self.h = lat0, lon0, w, h
        self.my = 111132.954 - 559.822 * np.cos(2 * np.radians(lat0)) + 1.175 * np.cos(4 * np.radians(lat0))   # 위도 1°(m)
        self.mx = 111412.84 * np.cos(np.radians(lat0)) - 93.5 * np.cos(3 * np.radians(lat0))                    # 경도 1°(m)

    def ll(self, x, z):
        return self.lat0 - np.asarray(z) / self.my, self.lon0 + np.asarray(x) / self.mx

    def xz(self, lat, lon):
        return (np.asarray(lon) - self.lon0) * self.mx, (self.lat0 - np.asarray(lat)) * self.my

    def bounds_ll(self):
        la0, lo0 = self.ll(-self.w / 2, self.h / 2)
        la1, lo1 = self.ll(self.w / 2, -self.h / 2)
        return la0, lo0, la1, lo1   # 남, 서, 북, 동
