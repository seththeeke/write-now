import React from 'react';
import './../styles/FontCarousel.css';
import './../App.css';
import Carousel from "react-multi-carousel";
import "react-multi-carousel/lib/styles.css";

class FontCarousel extends React.Component {

    constructor(props){
        super(props);
    }

    render() {
        let fontFamiliesArray = ["Luminari, fantasy", "Snell Roundhand, cursive", "Chalkduster, fantasy", "fantasy", "URW Chancery L, cursive"];
        let fontFamiliesItems = [];
        for (let i in fontFamiliesArray){
            let key = "font-carousel-" + i;
            let fontFamily = fontFamiliesArray[i];
            fontFamiliesItems.push(
                <div key={key} className="font-carousel-item" style={{ fontFamily: `${fontFamily}` }}>
                    {fontFamily}
                </div>
            )
        }

        let responsive = {
            superLargeDesktop: {
              // the naming can be any, depends on you.
              breakpoint: { max: 4000, min: 3000 },
              items: 8
            },
            desktop: {
              breakpoint: { max: 3000, min: 1024 },
              items: 5
            },
            tablet: {
              breakpoint: { max: 1024, min: 464 },
              items: 3
            },
            mobile: {
              breakpoint: { max: 464, min: 0 },
              items: 2
            }
          };
        return (
            <div className="stationary-carousel-container">
                <Carousel responsive={responsive}
                    swipeable={false}
                    draggable={false}
                    responsive={responsive}
                    ssr={true} // means to render carousel on server-side.
                    infinite={true}
                    autoPlay={this.props.deviceType !== "mobile" ? true : false}
                    autoPlaySpeed={1500}
                    customTransition="all .5"
                    transitionDuration={500}
                    containerClass="carousel-container"
                    removeArrowOnDeviceType={["tablet", "mobile"]}
                    deviceType={this.props.deviceType}
                    dotListClass="custom-dot-list-style"
                    itemClass="carousel-item-padding-40-px"
                    arrows={false}
                    showDots={false}
                    rtl={true}
                >
                    {fontFamiliesItems}
                </Carousel>
            </div>);
    }
}

export default FontCarousel;