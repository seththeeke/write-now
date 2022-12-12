import React from 'react';
import './../styles/CarouselHomePageSection.css';
import './../App.css';
import StationaryCarousel from './../components/StationaryCarousel';
import FontCarousel from '../components/FontCarousel';

class CarouselHomePageSection extends React.Component {
    render() {
        return (
            <div>
                <StationaryCarousel></StationaryCarousel>
                <FontCarousel></FontCarousel>
            </div>
        )
    }
}

export default CarouselHomePageSection;
