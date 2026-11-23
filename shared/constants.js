// Values the backend and the frontend must agree on. Both import this file.

// Every property type in the listings data, most common first. The Property
// schema accepts only these, and the frontend's forms and filter offer them.
export const PROPERTY_TYPES = [
  "דירה",
  "בית פרטי/ קוטג'",
  "דירת גן",
  "גג/ פנטהאוז",
  "דו משפחתי",
  "מגרשים",
  "דופלקס",
  "משק חקלאי/ נחלה",
  "קב' רכישה/ זכות לנכס",
  "טריפלקס",
  "בניין מגורים",
  "דיור מוגן",
  "יחידת דיור",
  "חניה",
  "סטודיו/ לופט",
  "מחסן",
  "מרתף/ פרטר",
  "כללי",
  "משק עזר",
  "תיירות ונופש",
];

// A closed inquiry is deleted this many days after it was closed. Guests are
// told so in the inquiry form.
export const CLOSED_INQUIRY_RETENTION_DAYS = 180;

// Longest message the AI assistant accepts.
export const MAX_CHAT_MESSAGE_LENGTH = 1000;
