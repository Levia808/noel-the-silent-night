from pathlib import Path
import json
import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from PIL import Image

ROOT = Path(__file__).resolve().parent
WORK = ROOT.parent.parent / '.work' / 'terrain'
WORK.mkdir(parents=True, exist_ok=True)
SOURCE = ROOT / 'source' / 'Copernicus_DSM_COG_10_N45_00_E006_00_DEM.tif'
TEX = ROOT / 'textures'
ROCK = Image.open(TEX / 'rock_01_diff_1k.jpg').convert('RGB')
ROCK_N = Image.open(TEX / 'rock_01_nor_1k.jpg').convert('RGB')
ROCK_R = Image.open(TEX / 'rock_01_rough_1k.jpg').convert('L')
SNOW = Image.open(TEX / 'Snow004_1K-JPG_Color.jpg').convert('RGB')
SNOW_N = Image.open(TEX / 'Snow004_1K-JPG_NormalGL.jpg').convert('RGB')
SNOW_R = Image.open(TEX / 'Snow004_1K-JPG_Roughness.jpg').convert('L')

# Easting and northing extents are in UTM zone 32N. The source is the 30 m
# Copernicus DEM tile covering the real Mont Blanc region.
RANGES = [
    dict(
        name='mont-blanc-continuous',
        bounds=(300000, 5047000, 343000, 5096000),
        step=64,
        center=(330655, 5090429),
        offset=(0, 0),
        horizontal=0.0042,
        vertical=0.0042,
        base=1767,
        repeat=24,
    ),
]

def smoothstep(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)

def srgb_to_linear(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)

def linear_to_srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1/2.4) - 0.055)

def tiled(image, width, height, repeat):
    a = np.asarray(image)
    iy = (np.arange(height) * repeat * a.shape[0] // height).astype(int) % a.shape[0]
    ix = (np.arange(width) * repeat * a.shape[1] // width).astype(int) % a.shape[1]
    return a[iy[:, None], ix[None, :]]

def material_maps(item, elevation, dx, dy, shore):
    gx = np.gradient(elevation, dx, axis=1)
    north_gradient = -np.gradient(elevation, dy, axis=0)
    inv_length = 1 / np.sqrt(1 + gx*gx + north_gradient*north_gradient)
    normal_up = inv_length
    north_facing = -north_gradient * inv_length
    snowline = smoothstep(1050 - 220*north_facing, 2100 - 220*north_facing, elevation)
    gentle_slope = smoothstep(0.56, 0.9, normal_up)
    curvature = np.gradient(gx, dx, axis=1) + np.gradient(-north_gradient, dy, axis=0)
    exposed_ridge = smoothstep(0.0005, 0.008, -curvature)
    snow_catch = smoothstep(0.0005, 0.008, curvature)
    snow_mask = np.clip(
        snowline * (0.18 + 0.82*gentle_slope) * (1 - 0.16*exposed_ridge + 0.07*snow_catch),
        0,
        1,
    )

    snow_mask = np.maximum(snow_mask, 1 - smoothstep(0, 7, np.abs(shore)))
    width, height, repeat = 1280, 1536, item['repeat']
    mask_image = Image.fromarray(np.uint8(snow_mask * 255)).resize((width, height), Image.Resampling.BICUBIC)
    mask = np.asarray(mask_image, dtype=np.float32)[:, :, None] / 255
    rock = srgb_to_linear(tiled(ROCK, width, height, repeat).astype(np.float32))
    snow = srgb_to_linear(tiled(SNOW, width, height, repeat).astype(np.float32))
    color = rock * np.array([0.24, 0.31, 0.43]) + (snow * np.array([0.34, 0.44, 0.59]) - rock * np.array([0.24, 0.31, 0.43])) * mask
    wet = Image.fromarray(np.float32(1 - smoothstep(0, 0.65, np.abs(shore))))
    wet = np.asarray(wet.resize((width, height), Image.Resampling.BILINEAR))
    # Darker crevices and steeper exposed faces retain the measured erosion pattern.
    relief = (0.44 + 0.56*smoothstep(0.58, 0.99, normal_up))*(1-0.31*snow_catch)
    relief = np.asarray(Image.fromarray(relief.astype('f')).resize((width,height), Image.Resampling.BILINEAR))
    color *= ((1 - 0.46*wet) * relief)[:, :, None]
    base = WORK / item['name']
    Image.fromarray(np.uint8(np.clip(linear_to_srgb(color)*255 + .5, 0, 255))).save(str(base) + '_color.jpg', quality=94, subsampling=0)

    rn = tiled(ROCK_N, width, height, repeat).astype(np.float32) / 127.5 - 1
    sn = tiled(SNOW_N, width, height, repeat).astype(np.float32) / 127.5 - 1
    nm = rn * (1-mask) + sn * mask
    nm /= np.maximum(np.linalg.norm(nm, axis=2, keepdims=True), 1e-5)
    Image.fromarray(np.uint8(np.clip((nm*.5+.5)*255+.5, 0, 255))).save(str(base) + '_normal.jpg', quality=96, subsampling=0)

    rr = tiled(ROCK_R, width, height, repeat).astype(np.float32) / 255
    sr = tiled(SNOW_R, width, height, repeat).astype(np.float32) / 255
    rough = rr * (1-mask[:, :, 0]) + sr * mask[:, :, 0]
    Image.fromarray(np.uint8(rough*255 + .5)).save(str(base) + '_roughness.jpg', quality=96, subsampling=0)
    return float(snow_mask.mean()), float(snow_mask.max())

with rasterio.open(SOURCE) as src:
    print('Source', src.width, src.height, src.crs, src.bounds, flush=True)
    for item in RANGES:
        left, bottom, right, top = item['bounds']
        width = 2*round((right-left)/item['step']/2) + 1
        height = 2*round((top-bottom)/item['step']/2) + 1
        transform = from_bounds(left, bottom, right, top, width, height)
        dem = np.empty((height, width), dtype=np.float32)
        dem.fill(np.nan)
        reproject(
            source=rasterio.band(src, 1), destination=dem,
            src_transform=src.transform, src_crs=src.crs,
            dst_transform=transform, dst_crs='EPSG:32632',
            resampling=Resampling.bilinear, dst_nodata=np.nan,
        )
        if not np.isfinite(dem).all():
            raise ValueError(f"Missing elevations in {item['name']}: {np.count_nonzero(~np.isfinite(dem))}")
        # Extend reverse views with reflected samples. Even intervals keep both LODs aligned.
        dx, dy = (right-left)/(width-1), (top-bottom)/(height-1)
        dem = np.pad(dem, ((384, 0), (0, 200)), mode='reflect')
        top += 384 * dy
        right += 200 * dx
        item['bounds'] = [left, bottom, right, top]
        height, width = dem.shape
        x = (np.linspace(left, right, width) - item['center'][0])[None, :] * item['horizontal']
        z = (np.linspace(top, bottom, height) - item['center'][1])[:, None] * item['horizontal']
        # Positive inside the lake. Small headland supports the fir and presents.
        shore = 40 - np.hypot(x * 0.88, z - 39)
        shore -= 6.7 * np.exp(-((x/8)**2 + (z/18)**2))
        shore += (0.8*np.sin(x*.45 + z*.21) + 0.22*np.sin(x*1.3 - z*.8)
                  + 0.13*np.cos(x*2.7 + z*1.9)) * smoothstep(3, 10, np.abs(x))
        water_level = -0.14
        # A smooth valley floor prevents isolated flooded holes behind the bank.
        natural = (dem-item['base'])*item['vertical']
        upland = 0.34 + 0.5*(natural + np.sqrt(natural**2 + 0.52))
        ripples = 0.058*np.sin(x*1.8 + z*.61) + 0.042*np.cos(x*.94 - z*1.3)
        shelf = -water_level + ripples*smoothstep(4, 7, np.hypot(x,z))
        bank = shelf + (upland-shelf)*smoothstep(5, 23, -shore)
        bank *= 1 - np.exp(np.minimum(shore, 0)*2.1)
        basin = np.maximum(shore, 0)
        depth = 0.28*(1-np.exp(-basin)) + 6.4*smoothstep(0, 25, basin)
        terrain_y = water_level + bank - depth
        dem = item['base'] + terrain_y/item['vertical']
        npz = WORK / f"{item['name']}.npz"
        np.savez_compressed(npz, elevation=dem.astype('f'), terrain_height=terrain_y.astype('f'),
                            shoreline_sdf=shore.astype('f'), terrain_depth=depth.astype('f'), shoreline_mask=shore>0)
        # Match the 100 x 100 water plane, red = signed distance, green = depth.
        atlas = np.uint8(np.clip(np.stack([(shore+2)/12, depth/6.68, shore>0],axis=2)*255,0,255))
        bounds = ((-50-x.min())/np.ptp(x)*(width-1)+.5, (z.max()-89)/np.ptp(z)*(height-1)+.5,
                  (50-x.min())/np.ptp(x)*(width-1)+.5, (z.max()+11)/np.ptp(z)*(height-1)+.5)
        Image.fromarray(atlas).transform((1024,1024), Image.Transform.EXTENT, bounds,
            Image.Resampling.BILINEAR).save(ROOT.parent.parent / 'public' / 'shore.png')
        # Two-channel height field for cheap camera clearance and prop placement.
        bounds = ((-64-x.min())/np.ptp(x)*(width-1)+.5, (z.max()-48)/np.ptp(z)*(height-1)+.5,
                  (64-x.min())/np.ptp(x)*(width-1)+.5, (z.max()+96)/np.ptp(z)*(height-1)+.5)
        height_map = Image.fromarray(terrain_y.astype('f')).transform((512,576), Image.Transform.EXTENT,
                         bounds, Image.Resampling.BILINEAR)
        encoded = np.uint16(np.clip((np.asarray(height_map)+8)*2048,0,65535))
        Image.fromarray(np.uint8(np.stack([encoded>>8, encoded&255, encoded*0],axis=2))).save(
            ROOT.parent.parent / 'public' / 'elevations.png')
        item['shape'] = [height, width]
        item['pixel_size'] = [((right-left)/(width-1)), ((top-bottom)/(height-1))]
        snow_mean, snow_max = material_maps(item, dem, *item['pixel_size'], shore)
        valid = dem
        print(f"{item['name']}: {width}x{height}, {valid.min():.0f}–{valid.max():.0f} m, snow coverage {snow_mean:.2f}, source spacing {item['step']} m", flush=True)

metadata = {
    'source': 'Copernicus DEM GLO-30, DSM tile N45 E006, WGS 84',
    'projection': 'EPSG:32632 (WGS 84 / UTM zone 32N)',
    'ranges': RANGES,
    'snow': 'Winter snowline 1,050–2,100 m, adjusted for slope, north-facing aspect, and terrain curvature',
    'scene_origin_utm': [330655, 5090429],
    'scene_datum_m': 1767,
    'water_level_world': -0.14,
    'shoreline': 'A signed-distance lake basin is carved into the same real elevation mesh as the mountain foothills',
    'edge': 'Reflected source samples extend the reverse camera view',
}
(WORK / 'metadata.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
