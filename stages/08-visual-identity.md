# Visual identity

Before producing wireframes and visual mockups, we will establish a consistent
visual identity for Chesscape. Defining the color palette, logo, and application
icon early allows subsequent agents to work with the same design assets.

```text
Delegate this task to a fresh subagent using gpt-6.2-astra
with high reasoning effort.

Read INITIAL.md and the product discovery documentation.

Establish a cohesive visual identity for Chesscape using the
Enasis Network palette as the basis for color selection.

https://github.com/enasisnetwork/pixelena/blob/main/palette.html

Favor a dark application theme using the grayscale families
with a restrained accent color.

Define colors for each group.

- Application backgrounds, panels, borders, and text.
- Primary and secondary interactive elements.
- Light and dark chessboard squares.
- Move selection, highlighting, and valid move indicators.
- Move quality indicators and other contextual feedback.

Ensure sufficient contrast and do not rely on color alone
to communicate important information.

Design an original Chesscape logo, standalone application icon,
and browser favicon. Ensure the application icon remains
recognizable at small sizes.

Provide reusable source assets and define the selected colors
as design tokens that subsequent agents can reference.

Create docs/design/identity.html as a standalone visual reference
showing the palette, logo, icon, typography, chessboard colors,
and contextual indicators.

Maintain a consistent visual direction that complements the
pixelated Agent character designs described in INITIAL.md.

Do not create page layouts, visual mockups, or application code
during this stage.

Wait for the subagent to complete and report its deliverables.
```

Review the visual identity in `docs/design/identity.html` and save the
approved design assets before proceeding with wireframes.
