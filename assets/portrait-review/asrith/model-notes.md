# Asrith portrait study

Open [review.html](review.html) locally in a WebGL 2 browser. Drag the bust, use the arrow keys, or choose a view. The plus and minus keys zoom. Home resets the view. The viewer is self-contained and starts with a still portrait.

[Particle views](asrith-particles.png) · [Sculpture and wireframe](asrith-geometry.png) · [Binary glTF model](asrith-low-poly.glb)

## Likeness

The model uses the facial fit from the supplied photographs. That fit used 79 manually marked points on the front view, 24 on each profile and 12 on the three-quarter view. The low-detail reference informed the treatment of the curls, the crop at the shoulders and the particle lighting.

I compared the simplified surface with the original front-view measurements by projecting the 3D fit into the photo coordinates. Values below are rounded to the nearest pixel on the supplied 1,086-pixel-wide sheet. These are checks of the fit against its own inputs. They cannot establish an exact likeness.

| Feature | Photo tracing | Mesh projection |
| --- | ---: | ---: |
| Distance between outer eye corners | 287 px | 288 px |
| Width across the nose wings | 122 px | 124 px |
| Distance between mouth corners | 157 px | 155 px |
| Width between the two cheek landmarks | 363 px | 364 px |

The smaller views give less information about depth, particularly around the nose and the far eye behind the frames. The folds of the curls are simplified and the stubble is tonal. The neck and upper chest below the photographed collar are sculpted. The model contains no photographs or image textures.

## File structure

Both scenes in the GLB share the same Y-up coordinate system, facing positive Z. Total height is two model units. The review viewer contains a byte-identical copy of the GLB.

| Scene | Contents |
| --- | --- |
| 0, default | Eight indexed mesh parts with 8,334 triangles in total. These include a single continuous head, neck and shoulder surface, hair, eyes, irises, brows, moustache, rims and temple arms. |
| 1 | One glTF POINTS primitive containing 13,200 distinct surface positions and normals. The points remain fixed across all views. |

The facial, hair and bust samples come from Three.js MeshSurfaceSampler with visibility and spacing checks. The rims and temples use ordered samples projected onto their mesh to keep the outlines legible. The particle scene stores standard colors and a normalized four-byte attribute named `_TRAITS`. The review shader reads the components as stone value divided by 1.2, diameter multiplied by 50, part number divided by 255, and a fixed variation seed. It uses the solid surface for depth occlusion. Generic viewers may open only the default mesh or render single-pixel points. Use the supplied viewer for the intended appearance.

The [ICT-FaceKit license](../../../public/licenses/ICT-FaceKit-MIT.txt) for the fitted face basis is also embedded in the GLB. The offline viewer includes the applicable Three.js and font licenses.

The review files are separate from the live models and excluded from the production build.
