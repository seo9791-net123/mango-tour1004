import React from 'react';
import { PageContent, Product } from '../types';
import { ForMenPage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const ForMenPageWrapper: React.FC<Props> = (props) => <ForMenPage {...props} />;
export default ForMenPageWrapper;
