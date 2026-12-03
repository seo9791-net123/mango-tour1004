import React from 'react';
import { PageContent, Product } from '../types';
import { EventPage } from './HotelVillaPage';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const EventPageWrapper: React.FC<Props> = (props) => <EventPage {...props} />;
export default EventPageWrapper;
