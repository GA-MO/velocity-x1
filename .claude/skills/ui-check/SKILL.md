---
name: ui-check
description: Judge a UI change on the real screen at 375, 768 and 1280 in every state, against the request. Use after every UI change, or when asked how something looks. The verify skill runs the app and takes the screenshots; this skill says what to look for.
---

# Look at the real screen

Never guess what the UI looks like. Go and look.

1. Start the app and take the screenshots with the `verify` skill
   (`.claude/skills/verify/SKILL.md`). Its feature map lists every page, how to reach it and the
   command for each state. A component: `bun run verify start --storybook`, then
   `bun run verify shot "/iframe.html?id=features-film-hud--paused&viewMode=story"`.
2. Shoot every width (375, 768 and 1280, the default). A change to a scene needs the frames before,
   in and after it: jump with the scene bar, then scroll by hand and read the in-between frames.
3. Use it. Click what a user clicks: play, a scene number, every swatch, the turntable. For drag,
   Tab, hover and reduced motion, drive the same URL with your browser tool.
4. Look at each image and answer:
   - Does it match the request, point by point?
   - Is anything broken: overlap, overflow, clipped text, a caption over the car?
   - Is the subject whole and readable at 375, not a cropped piece of the wide shot?
   - Does it follow the rules of the picture in `docs/film.md`?
5. Fix and shoot again until it is right. Then `bun run verify stop`.
6. Report what changed, the widths and states you checked, the evidence files, and any decision
   you made.
