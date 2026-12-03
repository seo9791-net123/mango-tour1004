import React from 'react';
import { PageContent, Product } from '../types';
import { BusinessPage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const BusinessPageWrapper: React.FC<Props> = (props) => <BusinessPage {...props} />;
export default BusinessPageWrapper;
