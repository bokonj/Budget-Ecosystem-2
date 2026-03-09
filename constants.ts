export const NATIONAL = {
  monthlyTotal: 1600,
  weeklyTotal: 369,
  dailyTotal: 52,
  categories: {
    Food:           { monthly: 390  },
    Groceries:      { monthly: 520  },
    Utilities:      { monthly: 290  },
    Rent:           { monthly: 1784 },
    Transportation: { monthly: 820  },
    Gas:            { monthly: 175  },
    Shopping:       { monthly: 310  },
    Entertainment:  { monthly: 265  },
    Subscriptions:  { monthly: 86   },
    Tithes:         { monthly: 130  },
    Debt:           { monthly: 430  },
    Miscellaneous:  { monthly: 200  },
  },
  funFacts: [
    "The average American spends $1,497/year on coffee ☕",
    "Americans spend ~$3,000/year dining out 🍔",
    "The average household spends $219/month on subscriptions — up 3× from 2018 📱",
    "1 in 3 Americans spends more than they earn each month 📉",
    "Americans spend ~$1,100/year on impulse purchases 🛒",
    "Only 39% of Americans could cover a $1,000 emergency from savings 🚨",
    "The average American spends $784/year on lottery tickets 🎰",
  ],
}

export const SAMPLE_WIDE = `January
date\tFood\tUtilities\tSubscriptions\tRent\tShopping\tGas\tTithes\tMiscellaneous\tIncome
2-Jan\t\t\t\t\t\t\t\t\t$ 3,200.00
5-Jan\t$ 45.20\t\t\t\t\t\t\t\t
8-Jan\t\t$ 120.00\t\t\t\t\t\t\t
10-Jan\t\t\t$ 15.99\t\t\t\t\t\t
15-Jan\t\t\t\t$ 235.64\t\t\t\t\t
18-Jan\t$ 32.54\t\t\t\t\t\t\t\t
20-Jan\t\t\t\t\t$ 59.15\t\t\t\t
22-Jan\t\t\t\t\t\t$ 55.68\t\t\t
25-Jan\t\t\t\t\t\t\t$ 51.41\t\t
28-Jan\t\t\t\t\t\t\t\t$ 56.00\t
Total\t$ 77.74\t$ 120.00\t$ 15.99\t$ 235.64\t$ 59.15\t$ 55.68\t$ 51.41\t$ 56.00\t$ 3,200.00
Next Month Goal\t$ 70.00\t$ 110.00\t$ 15.99\t$ 235.64\t$ 50.00\t$ 50.00\t$ 51.41\t$ 50.00\t

February
date\tFood\tUtilities\tSubscriptions\tRent\tShopping\tGas\tTithes\tMiscellaneous\tIncome
1-Feb\t\t\t\t\t\t\t\t\t$ 3,200.00
3-Feb\t$ 12.99\t\t\t\t\t\t\t\t
5-Feb\t\t$ 108.39\t\t\t\t\t\t\t
10-Feb\t\t\t$ 15.99\t\t\t\t\t\t
15-Feb\t\t\t\t$ 235.64\t\t\t\t\t
20-Feb\t\t\t\t\t\t$ 55.68\t\t\t
25-Feb\t\t\t\t\t\t\t$ 51.41\t\t
Total\t$ 12.99\t$ 108.39\t$ 15.99\t$ 235.64\t$ 0.00\t$ 55.68\t$ 51.41\t$ 0.00\t$ 3,200.00`

export const SAMPLE_TALL = `2026-02-01\tRent payment\tRent\t235.64
2026-02-02\tCAVA restaurant\tFood\t12.99
2026-02-03\tKUB electric\tUtilities\t50.00
2026-02-05\tNetflix\tSubscriptions\t15.99
2026-02-07\tAmazon order\tShopping\t59.15
2026-02-10\tShell gas station\tGas\t55.68
2026-02-14\tChurch tithe\tTithes\t51.41
2026-02-18\tWalgreens\tMisc\t56.00
2026-02-20\tPayroll deposit\tIncome\t3200.00
2026-02-22\tSpotify\tSubscriptions\t9.99
2026-02-25\tWhole Foods\tFood\t78.34`
