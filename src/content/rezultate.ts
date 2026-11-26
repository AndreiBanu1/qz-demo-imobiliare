// The live measurements shown on /despre-demo (spec §10.3). From real runs on the live URL; the raw reports are in
// docs/rezultate/2026-11-26/ in the repo.
export const results: null | { date: string; summary: string } = {
  date: "2026-11-26",
  summary:
    "Măsurat pe 26 noiembrie 2026, pe adresa live. Lighthouse 13.6: 100 la performanță, accesibilitate și bune practici pe cinci pagini (ansamblul, un etaj, un apartament, un penthouse și formularul), pe telefon și pe desktop, adică 10 din 10 rulări. axe-core 4.14: nicio problemă de accesibilitate pe toate cele 133 de pagini și pe pagina de eroare, la lățimea unui telefon și a unui laptop. Testele automate (73 de teste Playwright și 104 teste unitare) trec, rulate local înainte de lansare.",
};
