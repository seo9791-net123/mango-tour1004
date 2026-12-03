import React from 'react';
import { PageContent, Product } from '../types';
import { TourPage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const TourPageWrapper: React.FC<Props> = (props) => <TourPage {...props} />;
export default TourPageWrapper;
