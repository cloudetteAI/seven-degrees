## Summary

-

## Checklist

- [ ] Security and Firestore rules changes are described, including allow/deny impact
- [ ] Privacy impact is described, and `docs/data-map.md` is updated when stored fields change
- [ ] Data classification stays Low unless a Moderate field is explicitly justified
- [ ] No new sensitive fields (email, legal name, phone, raw photo, tokens) were added
- [ ] `npm test` and `npm run test:rules` were run
- [ ] Accessibility was checked for the changed UI (labels, keyboard, contrast)
- [ ] Mobile and desktop screenshots are attached for UI changes
- [ ] Deploy plan is listed: Hosting and Firestore rules deploy separately
- [ ] Rollback plan is listed for Hosting and for rules

## Deploy and rollback

- Hosting:
- Rules:
- Rollback:
