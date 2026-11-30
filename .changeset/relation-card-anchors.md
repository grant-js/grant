---
'grant-web': minor
---

A count chip's **View all** opens the entity's page at the card for that relation instead of at the top. Every relationship card on the user, role, group and permission pages has an anchor named after its relation (`#users`, `#roles`, `#groups`, `#permissions`, `#tags`, and `#api-keys` on a user's page); the page scrolls the card to just below the sticky header once it has rendered and opens it if it was collapsed, also on back, forward and a pasted URL. `FeatureModuleCard` takes the anchor as a prop, and one hook does the scrolling.
