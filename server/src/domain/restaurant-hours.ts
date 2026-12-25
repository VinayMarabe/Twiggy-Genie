export function validServiceTime(value: string | undefined): string | undefined {
  return value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;
}

export function indiaServiceTime(date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
}

export function restaurantOpenAt(restaurant: any, serviceTime?: string): boolean {
  if (!restaurant?.is_open) return false;
  const hours = typeof restaurant.open_hours === "string"
    ? restaurant.open_hours.match(/^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/)
    : null;
  const time = validServiceTime(serviceTime);
  if (!hours || !time) return Boolean(restaurant.is_open);
  const opening = Number(hours[1]) * 60 + Number(hours[2]);
  const closing = Number(hours[3]) * 60 + Number(hours[4]);
  const [hour, minute] = time.split(":").map(Number);
  const current = hour * 60 + minute;
  return opening < closing ? current >= opening && current < closing : current >= opening || current < closing;
}
