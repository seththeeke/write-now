import React from 'react';
import './../styles/AppFooter.css';
import './../App.css';

class AppFooter extends React.Component {

    constructor(props){
        super(props);
    }

    render() {
        return (<div className="app-footer-container">
                    <div className="app-footer-body-wrapper">
                        <div className="company-info-wrapper">
                            <div>
                                Company
                            </div>
                            <div>
                                <div>About Us</div>
                                <div>Get Help</div>
                                <div>Contact Us</div>
                            </div>
                        </div>
                        <div className="company-services-wrapper">

                        </div>
                    </div>
                    <div className="app-footer-footer">
                        <div className="terms-of-use">
                            Terms of Use
                        </div>
                    </div>
                </div>);
    }
}

export default AppFooter;
