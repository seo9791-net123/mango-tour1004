import React from 'react';
import { PageContent, Product } from '../types';
import { FoodPage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const FoodPageWrapper: React.FC<Props> = (props) => <FoodPage {...props} />;
export default FoodPageWrapper;
