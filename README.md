# Smart Dining & Savings

Smart Dining helps diners decide where to eat, which card to use, and what they can expect to pay. The first commit provides a local Express API with fictional Pakistani restaurants, card products, and offers.

## Try the demo

Use Node.js 22 or later.

```sh
npm ci
npm test
npm start
```

Open `http://127.0.0.1:3000/api/catalog` to browse demo branches and card product IDs. In a second terminal, compare both cards for a Rs. 5,000 meal:

```sh
node -e "fetch('http://127.0.0.1:3000/api/deals/compare', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cardProductIds:['demo-platinum','demo-signature'],subtotal:500000,diningDate:'2026-12-05',area:'Gulberg',cuisine:'Italian',budget:450000})}).then(r=>r.json()).then(r=>console.dir(r,{depth:null}))"
```

The 20% offer ranks first. It takes Rs. 1,000 off the subtotal and leaves an estimated Rs. 4,200 bill after service. The 30% offer caps the discount at Rs. 500 and leaves an estimated Rs. 4,725 bill, so the Rs. 4,500 budget excludes it. Remove the budget to see both offers.

## API behavior

- `GET /api/catalog` returns branches and supported card products. `POST /api/deals/compare` matches selected products to branch-specific offers using the dining date, eligible weekdays, and minimum spend.
- Enter all monetary amounts as integer paisa. The demo evaluates one offer per bill. It applies the capped discount to the subtotal, calculates service on the discounted amount, then calculates tax on the discounted subtotal plus service. Real offers need configurable terms for the applicable calculation order.
- Filter by branch, area, cuisine, or final payable budget. Results show the discount, estimated total, and estimated savings against the same bill without an offer.
- Card product IDs represent cards diners say they hold. Checkout eligibility and final charges are confirmed at the restaurant.

## MVP roadmap

| Area | First release |
| --- | --- |
| Diner accounts | Add Firebase Auth and a Flutter card selector backed by a bank and card-product catalog. Store card-product IDs only and keep payment credentials out of the app. |
| Restaurant onboarding | Let verified restaurant staff manage branch-specific offers and terms. Store roles, branches, offers, and offer verification dates in PostgreSQL. Give admins a review and suspension queue. |
| Discover | Add restaurant search and filters for location, cuisine, and budget. Start with preference-based ranking, then evaluate Python and scikit-learn once there is enough opt-in interaction data. |
| Best Deals | Use the comparison engine for multi-card savings and bill estimates. Show terms, validity, source, and last verification date with each live offer. |
| Dining Assistant | Translate dining requests into structured filters. Use the same offer data and comparison engine as Best Deals, cite the returned offer terms, and surface missing inputs when needed. |

Pilot in one city with a small restaurant catalog. Track how recently offers were verified and how often diners report rejected offers. Consider savings history, QR redemption, notifications, a group dining optimizer, and bank or POS integration after the pilot.

## GitHub references

- Use the Compass sample to guide separation of Flutter views, view models, and data access. [Flutter samples](https://github.com/flutter/samples)
- Use the authentication sample to guide sign-in and local emulator setup. [Firebase Authentication quickstart](https://github.com/firebase/quickstart-flutter/tree/main/authentication)
- Use Friendly Eats as a reference for restaurant discovery and filter interactions. [Firebase Friendly Eats sample](https://github.com/firebase/quickstart-flutter/tree/main/firestore)
