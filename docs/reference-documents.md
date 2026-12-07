# Reference Documents

Date: 2026-12-06

The trainer assistant answers questions from these documents (FR-23). The team chooses them, and every user shares the same set. Users can't upload their own. They are UK sources, with a few international sports science papers where the UK has no official guidance.

Targets are calculated in code, not read from the documents at runtime (NFR-1). BMR uses the Henry equations, as in SACN's energy guidance (FR-2). The documents back up the assistant's explanations of those numbers.

## The list

| Area | Document | Publisher | Used for |
|---|---|---|---|
| Energy | Dietary Reference Values for Energy (2011) | SACN | Energy needs and the Henry equations for BMR |
| Daily targets | Government Dietary Recommendations (2016) | Public Health England | UK targets for energy, fibre, salt, iron, calcium and vitamin D by age and sex (FR-4) |
| Daily targets | Carbohydrates and Health (2015) | SACN | Fibre and sugar |
| Daily targets | Vitamin D and Health (2016) | SACN | Vitamin D |
| Daily targets | Salt and Health (2003) | SACN | Salt and sodium |
| Daily targets | Iron and Health (2010) | SACN | Iron |
| General eating | The Eatwell Guide | Public Health England | Balanced eating advice and meal plan checks |
| Training | UK Chief Medical Officers' Physical Activity Guidelines (2019) | Department of Health and Social Care | Minimum activity and strength guidance |
| Training | Progression Models in Resistance Training for Healthy Adults (2009) | American College of Sports Medicine | Programme design and progression (FR-14, FR-42) |
| Sports nutrition | Position stand: Protein and Exercise (2017) | International Society of Sports Nutrition | Protein targets |
| Sports nutrition | Position stand: Nutrient Timing (2017) | International Society of Sports Nutrition | Meal timing around training |
| Sports nutrition | Position stand: Diets and Body Composition (2017) | International Society of Sports Nutrition | Cutting and bulking advice |
| Safety | Physical activity in pregnancy guidance | UK Chief Medical Officers and NHS | Pregnancy and breastfeeding handling (NFR-2) |
| Safety | Support information | Beat (UK eating disorder charity) | Where to point the user if they keep asking for targets below the floor (NFR-2) |

## Rules for adding documents

- Use official or peer-reviewed sources only. The assistant treats everything here as trusted.
- Keep the documents out of the repository. Some are copyrighted, and they are loaded into storage by the import, not committed.
- Check the edition before importing. Guidance is revised, and the newest version replaces the old one.

## Importing

Upload the files to the S3 bucket, then run the import script. It reads every document in the bucket, splits it into chunks, embeds them and indexes them in OpenSearch. Rerunning it is safe: it replaces each document's chunks, so a new edition replaces the old one.

The import runs by hand because the list is short and rarely changes, and does not grow with users. Locally it runs as a script. In production it runs as a one-off job with the same image and environment variables. It must also be rerun after the embedding model changes, because vectors from different models can't be mixed ([ADR-004](adrs/adr-004-how-the-ai-model-provider-is-chosen.md)). If documents start arriving often, an S3 upload event sent to an SQS queue can trigger the same import code instead.
