# Review checklist for educators and fact-checkers

The exit criteria for roadmap Phases 2 and 3 ([PLAN.md §10](PLAN.md#10-roadmap)) are human reviews: an educator reviews all content, and someone fact-checks the "AI Today" packs (World 12 and Lab 15). This list collects the claims and judgement calls that the content's authors flagged for checking. It is a starting point, not a substitute for reading every lesson.

Content lives in `content/tier1/` (Worlds) and `content/tier2/` (Labs). Every claim was written from general knowledge without live source checks, so **dated and numeric claims need a source**.

## Highest priority: "AI Today" packs (re-check before every release)

**World 12 · AI Today & Tomorrow** (`w12-ai-today-and-tomorrow.yaml`, marked `updated: 2026-12`)
- AI helped predict millions of protein shapes, and that work won "a big science prize in 2024".
- AI helps find planets in telescope pictures; spot fractures in X-rays; water only dry plants; count animals in camera-trap photos; improve weather forecasts.
- "Many teams that build AI test each new version for safety before people can use it."
- "AI is now helping people build better AI", with people in charge (the Upgrade Loop is labelled a pretend game).

**Lab 15 · AI Today & the Frontier** (`l15-ai-today-frontier.yaml`, marked `updated: 2026-12`)
1. AI writes a large and growing share of the code at AI labs and helps with some research tasks; people still set goals and check results; nobody has shown AI improving itself without people.
2. Experts disagree on how fast this could go and on AGI (from within about 10 years to decades or never); surveys show a wide spread.
3. AI has predicted the shapes of more than 200 million proteins; part of the 2024 Nobel Prize in Chemistry.
4. Some AI weather models make a 10-day forecast in about a minute; big forecast centres run them alongside physics models; trained on about 40 years of reanalysis data from 1979.
5. AI screens crystals for battery materials, helps read scans and design drug candidates.
6. In 2025, AI systems scored at gold-medal level on International Mathematical Olympiad problems.
7. Several labs publish safety frameworks that track AI-research capability and promise extra safeguards above set levels.
8. The EU AI Act sets stricter rules for riskier uses (hiring, medicine); powerful systems are tested before release.
9. In 2025, about 100 experts from many countries published the first International AI Safety Report.
10. A few stickers can make a vision model misread a stop sign.
11. The Feedback Loop Simulator is a toy difference equation, always labelled "Toy model, not a prediction".

## Laws and policy (change often)
- EU AI Act: in force since August 2024, phasing in 2025–2027; banned uses include social scoring, emotion recognition in schools and workplaces, and manipulative toys; most live police face recognition in public places is banned; chatbots and deepfakes must be labelled (Article 50 from August 2026). **Check the current status of proposed delays.** (Labs 6, 9, 13, 15)
- EU Digital Services Act: the biggest platforms must offer a feed not based on profiling and may not show profiling-based ads to children. (Lab 12)
- UK Automated Vehicles Act 2024: the company behind a self-driving system is responsible while it drives itself; most provisions not yet in force. (Lab 11)
- New York City Local Law 144: yearly bias audits of automated hiring tools. (Lab 13)
- US regulators ruled in 2024 that robocalls using AI voices need consent. (Lab 7)
- China has rules on labelling AI-made content; South Korea passed a broad AI law in 2024; several US states have AI laws. (Labs 9, 13)
- US copyright: a prompt alone isn't enough for protection; human creative choices are; courts still deciding. (Lab 9)
- GDPR / EU rights over automated decisions. (Labs 5, 13)

## Real cases used (check facts and age-appropriateness)
- **Lab 2:** an income-averaging debt-letter scheme (Australia's "Robodebt", not named): hundreds of thousands of letters, ruled unlawful (2019), public inquiry (2023). *Confirm it suits ages 11–14.*
- **Lab 13:** England 2020 exam-grade algorithm (scrapped after protests); 2019 Swedish fine over a school's face-recognition attendance trial; ZIP code + birth date + sex identify most people in the US.
- **Labs 13 and 16:** 2018 news reports of a company dropping an experimental hiring AI that marked down CVs mentioning women's teams or colleges (company not named).
- **Lab 6:** 2019 US government test of 189 face-recognition algorithms (false-match gaps of 10–100× for some groups); wrongful arrests.
- **Lab 8:** 2023 case of New York lawyers fined for citing cases a chatbot made up (not named).
- **Lab 3:** about 3% wrong test labels across ten datasets (2021); few darker-skin images in skin-photo datasets (2021 review); the 2016 wolf/husky "snow" experiment.
- **Lab 9:** voice cloning from a few seconds of audio; deepfake scam calls.
- **Lab 10:** the 2016 boat-race reward-hacking example (unnamed); TD-Gammon (1992); a 2015 agent learning 49 arcade games; AlphaGo Zero beating AlphaGo 100–0; Deep Blue searching about 200 million positions a second.

## Numbers to source
- Lab 5: 1958 perceptron (400 sensors); the 1969 book "contributed to a long slump"; 2012 network trained on two gaming graphics cards; brain about 20 W; training energy "hundreds of homes" a year.
- Lab 6: ImageNet 2012 error 26% → 15%; 70,000 handwritten digits.
- Lab 7: Fourier 1822; hearing 20–20,000 Hz; phone calls 300–3,400 Hz; about 40 English phonemes; vowel formant averages; neural TTS since about 2016.
- Lab 8: a token is about ¾ of a word; trillions of training tokens; 2017 transformer.
- Lab 11: braking 15 m from 50 km/h, 60 m from 100 km/h; reaction time 0.7–1.5 s; 2004/2005 desert races; GPS a few metres, HD-map matching about 10 cm.
- Lab 13: data centres about 1–2% of world electricity; one chatbot answer "a fraction of a watt-hour to a few watt-hours"; employers expect more jobs created than lost by 2030; false stories spread faster than true ones; AI-writing detectors wrongly flag more second-language writing.
- Lab 16: hundreds of thousands of US telephone operators in 1950; about 6 in 10 2018 US job titles didn't exist in 1940; bank tellers kept growing after cash machines; a customer-support study found about 14% more problems solved per hour with an AI helper (others find smaller effects).
- Lab 2: A* published 1968; 255,168 possible noughts-and-crosses games (Lab 10's "549,946 positions" counts game-tree nodes; there are 5,478 distinct boards).

## Teaching simplifications (deliberate; check they don't mislead)
- World 3 uses one colour number per pixel (real screens store three); the grown-ups note says so.
- Lab 3 uses a nearest-average classifier (k-NN comes in Lab 4); TreeBuilder simplifies animal traits (snakes and lizards "lay eggs", penguin/platypus/crocodile "live in water").
- Lab 8 uses whole words as tokens; temperature is computed as probability ∝ count^(1/T).
- Lab 11's simulator caps camera range in fog (15 m) and at night (20 m); radar sees only cars; a person can be hit in the "surprise" scenario (described calmly).
- Lab 9's Denoise Stepper uses a real sampler with a "model" that is a cheat sheet of drawn pictures, and says so.
- Made-up names in the hallucination activity ("International Lunar Institute", "Marine Mind Institute", "Global Sleep Institute") and social handles (`@CityNevvs24`, `@storm_alerts_now`): **check none is a real organisation or account.**
- Capstone: a naive Bayes text classifier; the recycling project notes that rules differ by town.

## Authored judgements
- Which options and conditions answer whose concern in Lab 13's StakeholderCards; which permissions count as needed, fine or risky in Lab 14's LeastPrivilege; the career-role descriptions in Lab 16.
- Localisation: some Labs use £, GDPR and an England exam example.
- Narration: the recorded Explorer voice has not been listened to by a person (see [NARRATION.md](NARRATION.md)).
