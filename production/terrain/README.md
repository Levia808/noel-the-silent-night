# Alpine ranges: source, license and build

The scene uses measured terrain from the Mont Blanc and Chamonix region. The source is Copernicus DEM GLO-30, DSM tile N45 E006, supplied as a 3,600 × 3,600 GeoTIFF (`source/Copernicus_DSM_COG_10_N45_00_E006_00_DEM.tif`). This tile records real Alpine elevation, with sampled source elevations reaching 4,811 m. The build projects one 43 × 49 km crop into UTM zone 32N at 64 m spacing, with a 128 m fallback. The reverse view incorporates reflected samples at the crop boundary. The lake basin, shelf and island are sculpted into the mesh. The mountain surface keeps a common scale of 0.0042 scene units per metre on all three axes.

## Sources compared

| Candidate | Review | Decision |
| --- | --- | --- |
| Copernicus DEM GLO-30 | Free worldwide distribution and adaptation are permitted under the accompanying ESA-user license. It requires source and modification notices, a liability warning, and no suggestion of official endorsement. | Selected. The tile covers the actual Mont Blanc landscape, and the source raster, license, processing script, and editable Blender file are retained. |
| OpenTopography | Its catalogue offers multiple DEM providers. Reuse terms depend on the particular data product and upstream provider. | Useful discovery and download portal. The selected tile is archived directly with its own provider license. |
| NASA SRTM | A real global elevation alternative; available resolution and reuse conditions depend on the product and data-release pathway. | Compared as an alternative. A second global tile would be redundant beside the Copernicus source. |
| SwissALTI3D | Its STAC catalogue exposes 2 m and 0.5 m regional products around the Alps. The exact relevant item license and redistribution terms must be checked for each download. | Reviewed, not selected. The coarser global Copernicus tile was obtained and has an explicitly available distribution license for this worldwide site. |
| Sketchfab | Search results include `Pic Mont Blanc - Alps` by micmac (1,494,242 faces, CC Attribution), `Mont Blanc massif photographed from ISS` by Spaceport3D (961,159 faces, CC Attribution), and `Chamonix Mont Blanc` by xfischer (1,567,369 faces, CC Attribution-NonCommercial-ShareAlike). The latter is excluded from public redistribution; the first two are photogrammetric model packages with separate texture, coordinate, provenance and integration checks. A `Mt Cook Mountain New Zealand` result by bitanath has 127,040 faces under CC Attribution. | No model package selected. Public attribution status alone did not demonstrate a better editable multi-range landscape or natural snow and rock surface than the measured and reproducible local DEM workflow. |
| Poly Haven `Rock 01` and ambientCG `Snow 004` | Both material providers publish these texture assets under CC0/public-domain terms that allow redistribution. | Used as the diffuse, tangent-normal and roughness source textures. Generated per-range blends and the original source maps are preserved here. Attribution is not required by CC0, but these notices identify the sources. |
| BlenderGIS and GDAL | Open-source geospatial tools can import or transform terrain. | GDAL/rasterio performs a reproducible, headless reprojection; Blender 4.5 assembles and exports the terrain without a new add-on dependency. |

The layered ridgelines share one contiguous height field. The camera, snow cover, lake, woods and island are art directed. The model is unsuitable for surveying.

## Snow material and web LOD

`build.py` combines the rock and snow diffuse maps, normal maps and roughness maps. The snow mask uses source elevation plus the local slope and north-facing terrain normal, curvature and shoreline distance. Snow coverage is lower on steep terrain and follows a 1,050–2,100 m winter transition. This is an art-directed regional material, not a climatological snow simulation. The peak and ridge mesh is produced from source elevation samples rather than procedural peak functions.

`assemble.py` loads those baked maps into an editable Blender file, embeds their pixels, and stores relative `//textures/...` image paths. It exports two LODs. The compressed high and low GLBs are 5.50 and 3.70 MB after Meshopt. Both the primary and TSL planar reflection passes draw the selected LOD.

## Rebuild

Install Python dependencies `rasterio`, `numpy`, and `Pillow`, plus Blender 4.5 and the npm dependencies. With the repository root as the current directory:

```sh
python production/terrain/build.py
blender -b --python production/terrain/assemble.py
npm run pack:terrain
```

`build.py` puts derived temporary elevation arrays and image maps in the ignored `.work/terrain` directory. The source DEM, full upstream license PDF, CC0 maps, editable `AlpineRanges.blend`, and compressed runtime GLBs are kept in the source repository. The runtime textures are packed into the GLBs. Third-party input files keep their own terms and are not relicensed under MIT.

## License and required notice

The source DEM and derivative terrain remain subject to the included [ESA User License for Copernicus WorldDEM-30](source/ESA_User_License_Copernicus_WorldDEM-30.pdf). The required public data and modification source notices, required liability sentence, and non-endorsement statement are in [`public/licenses/Copernicus-DEM-Notice.txt`](../../public/licenses/Copernicus-DEM-Notice.txt), and are shipped with the Pages deployment. The public notice and full user license accompany the distributed GLBs. MIT covers original NOËL code and artwork only.

Source references:

- [Copernicus DEM GLO-30 open data distribution](https://registry.opendata.aws/copernicus-dem/) and the [official DEM terms](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf).
- [OpenTopography data portal](https://opentopography.org/) and [SwissALTI3D STAC API](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissalti3d/items).
- [NASA SRTM data catalogue](https://www.earthdata.nasa.gov/data/catalog/lpcloud-srtmgl1-003).
- [Poly Haven Rock 01](https://polyhaven.com/a/rock_01), [Poly Haven license](https://polyhaven.com/license), [ambientCG Snow 004](https://ambientcg.com/view?id=Snow004), [ambientCG license](https://docs.ambientcg.com/license/).
- [BlenderGIS](https://github.com/domlysz/BlenderGIS).
- [Sketchfab search results](https://sketchfab.com/3d-models/pic-mont-blanc-alps-e9d4d3f7f52c481dbbb2a36e2e0e9cc6). Each Sketchfab model has its own author and license; these models are not inputs to this project.
- [meshoptimizer](https://github.com/zeux/meshoptimizer), used for web mesh compression under its included MIT license.
