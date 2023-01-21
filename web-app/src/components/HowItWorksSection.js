import React from 'react';
import './../styles/HowItWorksSection.css';
import './../App.css';
import qrCode from "../img/qr-code.png";
import mail from "../img/mail.png";
import hunt from "../img/loupe.png";
import calligraphy from "../img/calligraphy.png";
import notification from "../img/notification.png";
import book from "../img/open-book.png";

class HowItWorksSection extends React.Component {

    constructor(props){
        super(props);
        this.icons = [qrCode, mail, hunt, calligraphy, notification, book];
    }

    render() {
        let icons = [];
        for (let i in this.icons) {
            let icon = this.icons[i];
            let key = "how-it-works-icon-"+i;
            icons.push(
                <div key={key} className="icon-container">
                    <img className="how-it-works-icon" src={icon} alt="icon"></img>
                </div>
            )
        }
        return (<div id="howItWorksSection" className="how-it-works-section-container">
                    <div className="how-it-works-description-container">
                        <div className="how-it-works-header">How It Works?</div>
                        <div className="how-it-works-description">Create an account and get access to dozens of stationaries and font styles for your letters completely free. We store your letters for safe keeping and you can share them with your loved one when you are ready and in a multitude of ways. You can select a professional hand written letter sent by mail(Coming Soon), they can signin and access their letter securely, or you can generate a QR code so they can view it anytime they want with no hassle. You can even import your old letters into WriteNow so you can keep everything in one place.</div>
                    </div>
                    <div className="icon-section-container">
                        {icons}
                    </div>
                </div>);
    }
}

export default HowItWorksSection;
