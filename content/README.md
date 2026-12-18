# Updating the travel record

Edit [travel.json](travel.json) for all routine updates. Change `currentLocation`
separately; adding a visit never changes where you are now.

Add an object to `visits`, for example:

```json
{
  "id": "tokyo-2027-05",
  "city": "Tokyo",
  "country": "Japan",
  "month": "2027-05",
  "latitude": 35.68,
  "longitude": 139.69
}
```

- Use unique IDs, including for return visits and `currentLocation`.
- Use `YYYY-MM` dates. The journal orders journeys newest first, keeping file
  order for ties. Within each ordinary journey, cities appear in reverse of that
  newest-first visit order to show the itinerary. The residence journey keeps
  file order. Future months show “Heading to” automatically.
- Choose a country from the editor suggestions and supply approximate city coordinates.
- Add an optional `note`. Edit or delete an entry to change or remove it.
- Untagged visits in the same country and month form a journey. A single
  untagged visit stands alone when there are no other untagged visits in that
  country and month. To explicitly group visits that belong to one trip, give
  them the same `tripId`, such as `japan-2027-05`. Use a different identifier for
  a separate trip, even in the same country and month. Trip IDs use lowercase
  letters, numbers and hyphens, beginning with a letter or number.
- Add `"isResidence": true` to a dated visit when that entry represents a
  residence. Omit it or set it to `false` for an ordinary visit.
  These two optional fields belong only on entries in `visits`.

Follow the [development setup](../README.md#development) to preview
<http://localhost:3000/whereabouts>. The [production build](../README.md#production-build)
validates the data. Commit and deploy through the normal workflow to publish.

Country highlights update automatically. The generated schema and map assets need
no manual edits for travel updates.
To regenerate the schema alone, run `python3 scripts/generate-travel-map.py --schema-only`.
