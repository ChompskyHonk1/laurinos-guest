export const RESTAURANT = {
  name: "Laurino's Tavern",
  city: 'Brewster, MA',
  phone: '(508) 896-6135',
  phoneHref: 'tel:+15088966135',
  taxLabel: '6.25% MA meals tax',
} as const;

export const ORDER_STATUS_STEPS = [
  { status: 'received', label: 'Received' },
  { status: 'in_kitchen', label: 'In kitchen' },
  { status: 'ready', label: 'Ready' },
  { status: 'picked_up', label: 'Picked up' },
] as const;
