import React from 'react';
import './../styles/PublicHomePage.css';
import './../App.css';
import HomePageLetterEditor from './../components/HomePageLetterEditor';
import HowItWorksSection from './../components/HowItWorksSection';
import HomePageHeader from './../components/HomePageHeader';
import CarouselHomePageSection from '../components/CarouselHomePageSection';
import ProductStatisticsHomePageSection from '../components/ProductStatisticsHomePageSection';

class PublicHomePage extends React.Component {
    render() {
        return (
            <div>
                <HomePageHeader></HomePageHeader>
                <HomePageLetterEditor></HomePageLetterEditor>
                <HowItWorksSection></HowItWorksSection>
                {/* https://github.com/seththeeke/write-now/issues/95 */}
                {/* <ProductStatisticsHomePageSection></ProductStatisticsHomePageSection> */}
                <CarouselHomePageSection></CarouselHomePageSection>
            </div>
        )
    }
}

export default PublicHomePage;
