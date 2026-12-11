export const getCategoryPrefix = (category: string) => {
  switch (category) {
    case 'Frames': return 'FR';
    case 'Lenses': return 'LN';
    case 'Sunglasses': return 'SG';
    case 'Contact Lenses': return 'CL';
    case 'Accessories': return 'AC';
    default: return 'OT';
  }
};
