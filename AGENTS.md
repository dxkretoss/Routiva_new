# Routiva Project Rules

**Mandatory Pre-Implementation Rule**: Always read and follow `docs/AI_RULES.md` (in addition to `docs/restriction.md`) before implementing any task, feature, component, page, Edge Function, or database change.

Follow these rules across every file and task in this repository:

1. **Zero Emojis or Unicode Icon Glyphs**:
   - Never use emojis or Unicode icon glyphs (`✕`, `✓`, `➔`, car/person emojis, etc.) in any UI component, badge, label, toast, modal, dropdown, or button.
   - Always use SVG icons from `lucide-react` (`Car`, `User`, `Check`, `X`, `ArrowRight`, `Sparkles`, `ShieldCheck`, `MapPin`, `Navigation`, etc.), or official logo assets from `public/assets/images/`.
2. **Edge Functions Only for Backend Calls**:
   - Never query Supabase tables directly from `src/` (`supabase.from(...)`). Route all backend calls through `invokeEdgeFunction()` in `src/lib/edgeFunctions.js` with token authentication (`x-routiva-token`).
3. **JavaScript Only in Frontend**:
   - Keep all frontend files in `.js` / `.jsx` (no `.ts` / `.tsx` files in `src/`).
4. **OKLCH Theme Consistency**:
   - Use the semantic OKLCH CSS tokens configured in `src/index.css` and `tailwind.config.js` (`bg-card`, `bg-secondary`, `border-border`, `text-foreground`, `text-primary`).
