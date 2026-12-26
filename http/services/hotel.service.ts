import { api } from "@/http/api/api";
import { privateApi } from "@/http/api/privateApi";
export interface HotelListing {
  id: string; name: string; city: string; area: string; roomType: string;
  description: string; imageUrl: string; price: number; capacity: number;
}
export interface ManagedHotel extends HotelListing { phone: string; inventory: number; active: boolean }
export interface HotelBooking {
  id: string; name: string; city: string; area: string; roomType: string;
  checkIn: string; checkOut: string; guests: number; price: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"; phone?: string | null;
  guestName?: string; guestPhone?: string;
}
export type HotelInput = Omit<ManagedHotel, "id">;
export type HotelQuery = { q: string; checkIn: string; checkOut: string; guests: number; page: number };
const unwrap = <T>(response: {data: T | {data: T}}): T => {
  const value = response.data;
  return value && typeof value === "object" && "data" in value ? (value as {data:T}).data : value as T;
};
export const hotelService = {
  async list(params: HotelQuery, signal?: AbortSignal) {
    return unwrap<{listings: HotelListing[];hasMore:boolean}>(await api.get("/hotels",{params,signal}));
  },
  async mine() { return unwrap<HotelBooking[]>(await privateApi.get("/hotels/bookings/me")); },
  async book(input: {listingId:string;checkIn:string;checkOut:string;guests:number;guestName:string;guestPhone:string}) {
    return unwrap<{id:string;status:string}>(await privateApi.post("/hotels/bookings",input));
  },
  async cancel(id: string) { await privateApi.patch("/hotels/bookings/"+encodeURIComponent(id)+"/cancel"); },
  async adminListings() { return unwrap<ManagedHotel[]>(await privateApi.get("/hotels/admin/listings")); },
  async adminBookings(status?:string) { return unwrap<HotelBooking[]>(await privateApi.get("/hotels/admin/bookings",{params:{status}})); },
  async save(input: HotelInput, id?:string) {
    return unwrap<ManagedHotel>(id?await privateApi.patch("/hotels/admin/listings/"+encodeURIComponent(id),input):await privateApi.post("/hotels/admin/listings",input));
  },
  async decide(id:string,status:"APPROVED"|"REJECTED"|"CANCELLED") { await privateApi.patch("/hotels/admin/bookings/"+encodeURIComponent(id),{status}); },
};
export function hotelError(error: unknown):string {
  const e=error as {response?:{data?:{message?:string|string[]},status?:number}};
  if(e.response?.status===404) return "Hotel service or listing is currently unavailable. Please try again later.";
  const message=e.response?.data?.message;
  if(Array.isArray(message))return message.join(", ");
  return typeof message==="string"?message:"Could not complete this request. Please try again.";
}
export const hotelDate = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kathmandu"}).format(new Date());
export const money = (value:number) => "रु "+Number(value).toLocaleString("en-NP");
