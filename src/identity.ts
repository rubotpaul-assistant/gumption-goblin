/**
 * How this server introduces itself in the MCP handshake.
 *
 * Claude reads the icon only as an inline PNG or JPEG of 64 to 128 px under 10 KB,
 * and drops serverInfo past about 16,000 characters, so the PNG is written out
 * here instead of linked. The drawing it comes from is
 * public/goblins/gumption.svg in Geoffe-Ga/creekmasons-auth.
 */
const icon = [
  "iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAAAwFBMVEXAOS8cGRX7+PEhHReK",
  "vE66OC6QxVEmJBotKiXt6uIRDQptnTl7qEVZdDVtKiI2NypLIx1QZTBymEFFVSqVMShniDw7",
  "RiVUUUyHhH60sqrl491xojsuMx5gfjjPzMaFLiZraGKmpJ2sqqNCRjKArklbJiB9sERgXFbT",
  "0Ml+e3WZ0lVlYluAfHcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAD0tSi8AAAAQHRSTlP/////////////////////////////////",
  "//////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAFPfcwQAACBdJREFUeNrt",
  "W4ly4jgQxWPLIsa3sXMAITMcO7O7//99qz50+MAxAULVFl1JwG5Z/dTqfjqszGYPechDHvKQ",
  "hzzkEhEo97f83TiMMSFc09+EgayI5TbNc+mjyDxPt0thtbc2v0xz3+uJn6fLW0OAykUq0VxP",
  "4K5MxS0hQOXQdm2u4wG86x8EFrxN88UBDRkPuLb5rvqjINzCCarKFFpo7KDLUQwM/Kt+0hs4",
  "QbUq1+bRdFPUZRwHSuK4rIvd2qjUn1ycieBTl4nZ0qcmwm+TlEHYkaBMGlarcv7yUwSOTfFp",
  "6IrZlutWbS9iNNgRuBcX0hTbjiNwbfJXMc1+se8btyCCwp+EoG1TpL6fjvSatq9+mvi0eYIQ",
  "N7rsdqxGtkkXKUbVyeRR/a/rLMbNE4RClz4VB5DQmDopemImILx8uBx8gApgjfXfNuaCoSBA",
  "+XvB5X1xokJoMpjEAk79p5InJ72Mw3hTNU1TFZAEve4vC1RuVDFJT+SjCW0QCukmj+iVT9l+",
  "WWeGdzEVWl1fSKPM6pIRpL0WCTehJY2g1EIK3V43KIycAFUW2TFI3agCgyAMKs/VRVnFqSB6",
  "1aH72VxODjAAdDeI1hOsleQjO/hFa40gDNaRqwEM0jXhRp/mUxdAaikWu8F5CDLAtzpn6PNk",
  "lGgASSQ9Z4D0nUe2rcrQ/Zay0zYArWp3gzTowASMAOWmAne0AUCjq02pRoWGSvJTcsj92pwG",
  "sEXM0sSi7QbtAG+Nle5KnYSJ7HaBTHQiljushUcnTQbkfh19Ek1uGYDAmxlzGKi27ASKAKVD",
  "E7Uz9uyTxA3CJNk7yhrhZfhormuabY37mzjDr0IDIE3MHAa/B0EktaR0qsFEgGPeJkk2PBZ2",
  "SMjRYemanl0y3R3scBLGnktUupmqgaXpBmRmCg/lTTZhkh1ooENELR3BW+PDKVYkpHG/6sfa",
  "dc5MmylCSmgnFtE3vkfRFibQIpgCwWfS9kBHR+XxYV+0og/oQ7nad2hKR2EWYk2maK5DUO5R",
  "U0UQPJES/KwsgmEdMDL3QW4qRdxh5sQgBwHYQbeGECCUdL4g1+zwfhUB+2QfLy8fGfCOsmIA",
  "DOvCHTVU+LrGNZsgmnJoUnIQGF7lbKAPuK9yXV3Nf/5A+TkHKw4PDOooDLEp1v0B33cpQgfB",
  "LmSH1tLhC+yBMMYCbz9Y3naKbH2KxJO6cC89h+EgjcnArhUClm7QUnC03UAPN9CYQlU6NzaU",
  "lbm6URCAk7qwMbwPPMMOJly+M19hJqBoD1crO63BgpgdUnE/+fj9nTyt+F+CS0d0GO2eZydT",
  "8Sp0ssNl6YPNg+Nihf1kBoGFqqkELdT9S80Jsl/wDSK5hAdO68KFGRIwvlaLo82BQ3/Mo4eC",
  "hUIAn+w/SI5woxr5ATYgxr0IrHyoZm6gvtM6He5egxWuFouAG9PqAScPKsJJCJguMvieKCMv",
  "2DQJYz00+EUZScijp3QhkyG4P6R6IWc7OTBzh2RobbxgqJQtjWPkXbv0vQ9gUNfo/EbHLrB6",
  "dyiedcOwoqJKYk2YheNm10i3CwZ1pooYK4VmVToExeDUs0QXIAIumriB5ri5F4RDuoSbpas0",
  "EZD2557EFplxweJo/GdTzQZaPw2HdNyLx4VxAM0E+ksG44LEuGBFEVSGLtnoVBsior4O26uG",
  "gJVxQHJyvq6nJciv9MCa5yltukWyOUHFXR3PPNbUICp6as1Eg7LTCasFUpFkKzzgPAHPPA0P",
  "Rn0dEoFKOcgr2wH+8LpV6CUYZMKRAOjJwNeG40APRwjgyBnQWy30F6EJkwE9HIQjk45gXAcB",
  "ygCcADixaHUWCDUFYgsATJbkyJRsUGcAoP3aG+KgoU5ANjh2AHQnnmOTUjtfZwBHZICxDuBO",
  "4FWtX5qRxAEQuFPvge2Zvk4DQAbiDpajezF2L0LVQlmwDwd2IYb3Rno6DEJlEylpPAB6uzEJ",
  "DWWAvr0d526GhJ/pKA3XAU+2R/Zt+giqgFizDC6Qkvm9mmjfIvD8qCEmlBcJMWET8ST38/1L",
  "B4F3RZluX+/KXheB2fsQE/el3Q0P/yJxt1Qm72DbtfQV3OB7X9hBp3cD3A3zi8S4/7x3CMJM",
  "Ep/f354ukLf3ZzMFPOsNgipNE/XfPy6U3zwJP/MtDu8gt5Z8X5O3ued/RsBjAJ4uBfD0AHBl",
  "AE9P511fGcDr83z+/Dr9+toAXiJgNVwKT7q+NoDXiPg9ep12fXUAz3r9+zzt+toAoCoyQHc/",
  "u/7/Abh7F9w/CO+ehvcnovtT8WM0vAOAe03J+J369SalZx/r0e/yOtPybshPnZbn5ztAb1y2",
  "FybZH2v+TzZ1YTKyLTSbsFnSkuhfbf+vaOrS7EshQC7we4tTb27sy4mLU/8rDuCzI153oWsS",
  "U9k/sQ7tLam94bMkU0+vdRf5BIDs++NLYn3x1bNteHoxl0Me0PYHNmT4CIUWmacXHDAUzsFV",
  "IejNGgDQ9pv2jlS91nsRB/vU7KKjfa2Dsoac2X7U6D05OsnWevE+XMUFR4iFHR3+4fZX7g5h",
  "3biHUFoOuN6JRgLwHHGINUkd74NgH9dJI9tHCW9xqNS8UmmFuIk8nfHnH6Y8G4A9B2Teb9sT",
  "reb4yy09wGnWO9QLGS9ud6rYAcCe6FFuerMjxd0YyMWye7jbz5fitue6nRjI6Xh7eiCalPkh",
  "XYqbn2y343Nu2cXJ9Zsf7jdHP3OHoh2q+oZ/LKDDr3kr0L75PyvgKO4tA33C8CzuaH/KEfBv",
  "gfCQhzzkIQ+5svwH61imC/N2/WUAAAAASUVORK5CYII=",
].join("");

export const identity = {
  title: "Gumption Goblin",
  description: 'Practice clear, respectful requests, and hear "no" with grace.',
  websiteUrl: "https://geoffe-gallinger.com/workshop/gumption-goblin/",
  icons: [
    {
      src: `data:image/png;base64,${icon}`,
      mimeType: "image/png",
      sizes: ["128x128"],
    },
  ],
};

export const instructions = [
  "Gumption Goblin offers small, harmless requests that will almost surely",
  "be turned down, so hearing no becomes ordinary, and keeps a record of",
  "each try for the signed-in account. A round is: draw a prompt, rate",
  "nervousness from 0 to 4 beforehand, make the request once, stay for the",
  "answer and say thanks, then complete the attempt with what happened. A no",
  "is the expected answer and counts as an attempt. So does a surprise yes,",
  "which the person is free to accept or turn down. Difficulty is how exposed",
  "an ask feels, not the odds of a yes. A prompt can always be skipped. Never",
  "encourage pushing past a no. A new prompt should also expect a no, and be",
  "truthful, quick to answer and easy on the person being asked.",
  "gumption_show_dashboard draws the streak, next ask and past tries as a card.",
].join(" ");
