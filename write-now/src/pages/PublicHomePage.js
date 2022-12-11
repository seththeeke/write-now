import React from 'react';
import './../styles/PublicHomePage.css';
import './../App.css';
import HomePageLetterEditor from './../components/HomePageLetterEditor';
import HowItWorksSection from './../components/HowItWorksSection';
import StationaryCarousel from './../components/StationaryCarousel';
import HomePageHeader from './../components/HomePageHeader';

class PublicHomePage extends React.Component {
    render() {
        return (
            <div>
                <HomePageHeader></HomePageHeader>
                <HomePageLetterEditor></HomePageLetterEditor>
                <HowItWorksSection></HowItWorksSection>
                <StationaryCarousel></StationaryCarousel>
            </div>
        )
    }
}

export default PublicHomePage;
