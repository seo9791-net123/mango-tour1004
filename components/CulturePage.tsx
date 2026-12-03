import React from 'react';
import { PageContent, Product } from '../types';
import { CulturePage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const CulturePageWrapper: React.FC<Props> = (props) => <CulturePage {...props} />;
export default CulturePageWrapper;
