# The stack section scrolls smoothly, menus are liquid glass: plan

## Cause of the slow scroll

The section shows about 110 faces. Each was blurred by a filter, cut by a mask, clipped to a circle and lit by a shade over
it, and the graphics chip did all of it again on every frame. Without the faces the section took a fifth of the time.

| Step | Where |
|---|---|
| Draw a hidden picture soft once, from 3 by 3 points, instead of a filter; showing blends to the real one | `components/ui/avatar.tsx`, `styles/veil.css` |
| Hidden initials are a soft shadow of themselves instead of a filter | `styles/veil.css` |
| Cut stacked faces by a shape where the browser can, else by the mask as before | `styles/controls.css` |
| Round the picture itself, and leave the shade off stacked faces | `styles/controls.css` |

## Menus

| Step | Where |
|---|---|
| A thin body, a light blur, light on the edge | `styles/glass.css` |
| A second lens in the shape of a menu bends the page at the rim | `components/ui/lens.tsx`, `styles/motion.css` |
| The facts in the corner menu are clear tiles, not grey ones | `styles/dock.css` |
