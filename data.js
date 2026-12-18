/* =========================================================================
   SATURDAY — all the content lives here. Edit freely; no logic in this file.

   • To grey out a place ("Not today (protests nearby)"), change its
       status: "ok"   →   status: "avoid"
   • `map` (optional) overrides what is searched on Google Maps.
   • `backup` (optional) shows a "Plan B: …" line.
   • mood: "adventure" | "spicy" | "cosy" | "chill"
   • Lunch only: style ("french", "japanese", …) and price ("€", "€€", "€€€").
   ========================================================================= */

const WELCOME_LINES = [
  "Saturday.",
  "You & me.",
  "Somewhere you'll brag about.",
  "Wear something elegant.",
];

const DATE_LABEL = "Saturday 19 December";

const CATEGORIES = {
  shopping: {
    title: "Shopping",
    emoji: "🛍️",
    time: "Late morning",
    intro: "Where do we wander?",
    options: [
      {
        id: "samaritaine",
        name: "La Samaritaine",
        desc: "Art Nouveau department store by the Pont Neuf, with a perfume and beauty floor.",
        address: "9 rue de la Monnaie, 1st",
        mood: "spicy",
        backup: "Saint-Germain boutiques (rue de Buci / rue du Four)",
        status: "ok",
      },
      {
        id: "saint-honore",
        name: "Rue Saint-Honoré & Place Vendôme",
        desc: "Luxury window-shopping.",
        address: "1st",
        map: "Place Vendôme, Paris",
        mood: "spicy",
        backup: "Galerie Vivienne",
        status: "ok",
      },
      {
        id: "vivienne",
        name: "Galerie Vivienne",
        desc: "19th-century covered passage next to Palais-Royal.",
        address: "4 rue des Petits-Champs, 2nd",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "marais",
        name: "Le Marais",
        desc: "Independent boutiques on the west side, around rue des Francs-Bourgeois.",
        address: "Rue des Francs-Bourgeois, 3rd/4th",
        map: "Rue des Francs-Bourgeois, Paris",
        mood: "adventure",
        backup: "Saint-Germain boutiques",
        status: "ok",
      },
    ],
  },

  perfume: {
    title: "Perfume",
    emoji: "🌸",
    time: "Late morning",
    intro: "Find a scent for today.",
    options: [
      {
        id: "lutens",
        name: "Serge Lutens",
        desc: "The iconic boutique hidden in the Palais-Royal gardens.",
        address: "142 Galerie de Valois, 1st",
        mood: "spicy",
        status: "ok",
      },
      {
        id: "ex-nihilo",
        name: "Ex Nihilo",
        desc: "Modern Parisian house on rue Saint-Honoré, where you can personalise a scent.",
        address: "352 rue Saint-Honoré, 1st",
        mood: "adventure",
        status: "ok",
      },
      {
        id: "matiere",
        name: "Matière Première",
        desc: "A bright new flagship on rue Saint-Honoré.",
        address: "306 rue Saint-Honoré, 1st",
        mood: "chill",
        status: "ok",
      },
      {
        id: "liquides",
        name: "Liquides",
        desc: "A perfume bar in the Marais.",
        address: "9 rue de Normandie, 3rd",
        mood: "adventure",
        status: "ok",
      },
      {
        id: "samaritaine-perfume",
        name: "La Samaritaine perfume floor",
        desc: "Lots of brands in one place.",
        address: "9 rue de la Monnaie, 1st",
        map: "La Samaritaine, 9 rue de la Monnaie, Paris",
        mood: "chill",
        status: "ok",
      },
    ],
  },

  lunch: {
    title: "Lunch",
    emoji: "🍽️",
    time: "~12:30",
    intro: "Before the Louvre. Pick a craving.",
    /* Tabs shown on the Lunch screen, in this order. Each option has a matching `style`. */
    styles: ["french", "japanese", "cambodian", "korean", "vietnamese"],
    /* price: "€" cheap · "€€" mid · "€€€" treat (rough guide) */
    options: [
      /* ---- French ---- */
      {
        id: "chartier",
        name: "Bouillon Chartier",
        desc: "1896 Belle Époque dining hall, classic French dishes at tiny prices. Expect a short queue.",
        address: "7 rue du Faubourg Montmartre, 9th",
        style: "french",
        price: "€",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "epi-dor",
        name: "À l'Épi d'Or",
        desc: "Classic Parisian bistro by chef Jean-François Piège.",
        address: "25 rue Jean-Jacques Rousseau, 1st",
        style: "french",
        price: "€€",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "procope-lunch",
        name: "Le Procope",
        desc: "Paris's historic café-restaurant, since 1686.",
        address: "13 rue de l'Ancienne Comédie, 6th",
        style: "french",
        price: "€€",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "marly",
        name: "Café Marly",
        desc: "Terrace under the Louvre arcades, facing the pyramid.",
        address: "Cour Napoléon, 93 rue de Rivoli, 1st",
        map: "Café Marly, 93 rue de Rivoli, Paris",
        style: "french",
        price: "€€€",
        mood: "spicy",
        status: "ok",
      },
      {
        id: "loulou",
        name: "Loulou",
        desc: "Restaurant of the Musée des Arts Décoratifs, terrace facing the Tuileries.",
        address: "107 rue de Rivoli, 1st",
        style: "french",
        price: "€€€",
        mood: "spicy",
        status: "ok",
      },

      /* ---- Japanese ---- */
      {
        id: "higuma",
        name: "Higuma",
        desc: "Busy, no-fuss ramen and gyoza counter in the Japanese quarter.",
        address: "32 bis rue Sainte-Anne, 1st",
        style: "japanese",
        price: "€",
        mood: "chill",
        status: "ok",
      },
      {
        id: "sanukiya",
        name: "Sanukiya",
        desc: "Handmade udon in the Japanese quarter by rue Sainte-Anne.",
        address: "9 rue d'Argenteuil, 1st",
        style: "japanese",
        price: "€",
        mood: "adventure",
        status: "ok",
      },

      /* ---- Cambodian ---- */
      {
        id: "petit-cambodge",
        name: "Le Petit Cambodge",
        desc: "Famous bobun bowls by the Canal Saint-Martin.",
        address: "20 rue Alibert, 10th",
        style: "cambodian",
        price: "€€",
        mood: "adventure",
        status: "ok",
      },
      {
        id: "le-cambodge",
        name: "Le Cambodge",
        desc: "Hearty, affordable Cambodian and Vietnamese classics.",
        address: "10 avenue Richerand, 10th",
        style: "cambodian",
        price: "€€",
        mood: "cosy",
        status: "ok",
      },

      /* ---- Korean ---- */
      {
        id: "guibine",
        name: "Guibine",
        desc: "Good-value Korean barbecue lunch set, bibimbap too.",
        address: "44 rue Sainte-Anne, 2nd",
        style: "korean",
        price: "€",
        mood: "spicy",
        status: "ok",
      },
      {
        id: "sam-chic",
        name: "Sam Chic",
        desc: "Traditional Korean spot with a starter + bibimbap lunch menu.",
        address: "11 rue Rameau, 2nd",
        style: "korean",
        price: "€",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "marimari",
        name: "MariMari",
        desc: "Tiny street-food counter for Korean kimbap rolls.",
        address: "23 rue d'Antin, 2nd",
        style: "korean",
        price: "€",
        mood: "chill",
        status: "ok",
      },

      /* ---- Vietnamese ---- */
      {
        id: "pho14-opera",
        name: "Pho 14 Opéra",
        desc: "Cosy little pho and rice-plate spot, a few minutes from the Louvre.",
        address: "17 rue Molière, 1st",
        style: "vietnamese",
        price: "€",
        mood: "chill",
        status: "ok",
      },
      {
        id: "song-heng",
        name: "Song Heng",
        desc: "Tiny Marais legend serving only pho and bo bun. Lunch only, worth the queue.",
        address: "3 rue Volta, 3rd",
        style: "vietnamese",
        price: "€",
        mood: "adventure",
        status: "ok",
      },
    ],
  },

  coffee: {
    title: "Coffee",
    emoji: "☕",
    time: "~16:45",
    intro: "A warm break after the Louvre.",
    options: [
      {
        id: "beaux-arts",
        name: "Café des Beaux Arts",
        desc: "Early-1900s Parisian café facing the Pont des Arts and the Louvre.",
        address: "7 quai Malaquais, 6th",
        mood: "chill",
        status: "ok",
      },
      {
        id: "procope-tea",
        name: "Le Procope (tea room)",
        desc: "The oldest café in Paris, with coffee, pastries and ice cream.",
        address: "13 rue de l'Ancienne Comédie, 6th",
        map: "Le Procope, 13 rue de l'Ancienne Comédie, Paris",
        mood: "cosy",
        status: "ok",
      },
      {
        id: "deux-magots",
        name: "Les Deux Magots",
        desc: "Legendary Saint-Germain café, since 1884.",
        address: "6 place Saint-Germain-des-Prés, 6th",
        mood: "chill",
        status: "ok",
      },
    ],
  },
};

/* The day: shown as a 2-column grid (read left → right), the surprise sits alone at the bottom. */
const TIMELINE = [
  { type: "pick", category: "shopping" },
  { type: "pick", category: "perfume" },
  { type: "pick", category: "lunch" },
  /* tapping the Louvre tile pops up `popup` in the middle of the screen */
  { type: "louvre", emoji: "🖼️", title: "Louvre", time: "14:30", hint: "tap me ✨", popup: "Booked already" },
  { type: "pick", category: "coffee" },
  { type: "pictures", emoji: "📸", title: "Pictures", time: "All day long" },
  { type: "surprise", time: "18:30" },
];

/* Colour wheel for the Pictures game. */
const COLOURS = [
  { name: "Red", hex: "#d6323f" },
  { name: "Orange", hex: "#ef8a2e" },
  { name: "Yellow", hex: "#f4cf3a" },
  { name: "Green", hex: "#2f8f5b" },
  { name: "Blue", hex: "#3a6fd1" },
  { name: "Purple", hex: "#7c4fc0" },
  { name: "Pink", hex: "#f08db4" },
  { name: "White", hex: "#ffffff" },
  { name: "Black", hex: "#1d1a1a" },
  { name: "Gold", hex: "#c9a227" },
];

/* The locked last stop. Change `code` whenever you like (not case-sensitive). */
const SURPRISE = {
  code: "6767",
  name: "Monsieur Morton at Le Maresquier",
  text: "Belle Époque brasserie by day, jazz club by night.",
  address: "12 place Saint-Augustin, 8th",
  map: "Le Maresquier, 12 place Saint-Augustin, Paris",
};
