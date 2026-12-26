# Rive Editor Import & Rigging Guide — Raju (Concept 1)

1. **Import `raju-rigged.svg`** into Rive Editor on a `480 × 520` transparent artboard named `Raju`.
2. **Layer / Bone Hierarchy** (preserved by SVG `<g id="...">` groups):
   - `raju-body` (root group, pivot at bottom center `200, 520`)
     - `raju-torso` (mandarin-collar cream shirt, buttons, waist tie)
     - `raju-apron` (`#E85D1A` bib apron, straps, `raju-lamp-pin`)
     - `raju-neck`
     - `raju-head` (pivot at `200, 274`)
       - `raju-hair` (swept pompadour)
       - `raju-face`, `raju-brow-l`, `raju-brow-r`, `raju-eye-l`, `raju-eye-r`, `raju-mouth`
     - `raju-arm-r` -> `raju-forearm-r` -> `raju-hand-r`
     - `raju-arm-l` -> `raju-forearm-l` -> `raju-hand-l`
3. **Recommended State Machine (`RajuStateMachine`) Inputs**:
   - `state` (Number): `0=idle, 1=greeting, 2=listening, 3=thinking, 4=speaking, 5=recommending, 6=excited, 7=success, 8=error, 9=apologetic, 10=farewell`
   - `isSpeaking` (Boolean) & `mouthOpen` (Number `0..1`)
   - `isListening` (Boolean)
4. **Export** as `public/assets/raju/concept-1-bistro/raju.riv` once rigged in Rive Editor.
