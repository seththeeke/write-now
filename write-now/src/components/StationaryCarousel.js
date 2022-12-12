import React from 'react';
import './../styles/StationaryCarousel.css';
import './../App.css';
import Carousel from "react-multi-carousel";
import "react-multi-carousel/lib/styles.css";

// Needs to be replaced with WriteNow Stationary
import flowOutlineStationery from "../img/flow-outline-stationery.jpeg";
import pumpkinStationary from "../img/pumpkin-stationery.jpeg";
import vintageBirds from "../img/vintage-bird-roses-stationary.jpeg";

class StationaryCarousel extends React.Component {

    constructor(props){
        super(props);
    }

    render() {
        let responsive = {
            superLargeDesktop: {
              // the naming can be any, depends on you.
              breakpoint: { max: 4000, min: 3000 },
              items: 5
            },
            desktop: {
              breakpoint: { max: 3000, min: 1024 },
              items: 3
            },
            tablet: {
              breakpoint: { max: 1024, min: 464 },
              items: 2
            },
            mobile: {
              breakpoint: { max: 464, min: 0 },
              items: 1
            }
          };
        return (
            <div className="stationary-carousel-container">
                <Carousel responsive={responsive}
                    swipeable={false}
                    draggable={false}
                    responsive={responsive}
                    // ssr={true} // means to render carousel on server-side.
                    infinite={true}
                    autoPlay={this.props.deviceType !== "mobile" ? true : false}
                    autoPlaySpeed={1000}
                    customTransition="all .5"
                    transitionDuration={500}
                    containerClass="carousel-container"
                    removeArrowOnDeviceType={["tablet", "mobile"]}
                    deviceType={this.props.deviceType}
                    dotListClass="custom-dot-list-style"
                    itemClass="carousel-item-padding-40-px"
                    arrows={false}
                    showDots={false}
                >
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={flowOutlineStationery} alt="stationary-select"></img>
                    </div>
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={pumpkinStationary} alt="stationary-select"></img>
                    </div>
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={vintageBirds} alt="stationary-select"></img>
                    </div>
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={flowOutlineStationery} alt="stationary-select"></img>
                    </div>
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={pumpkinStationary} alt="stationary-select"></img>
                    </div>
                    <div className="stationary-carousel-item">
                        <img className="stationary-carousel-image" src={vintageBirds} alt="stationary-select"></img>
                    </div>
                </Carousel>
            </div>);
    }
}

export default StationaryCarousel;