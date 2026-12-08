import { parseIPv4 } from "../../domain/addressing";

/** Accepts an IPv4 address or nothing, for the gateway, DHCP and DNS cells. */
export const acceptIp = (text: string) => (text === "" || parseIPv4(text) !== undefined ? text : undefined);
