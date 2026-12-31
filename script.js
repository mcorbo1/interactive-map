
// ----------- SETTINGS

const NYC_CENTER = { lat: 40.710762, lng: -73.995200 };
const DEFAULT_ZOOM = 14;  // the zoom the map starts at. Bigger numbers are closer in.
const WTC_CORNER = { lat: 40.71075, lng: -74.012972};
const CIRCLE_RADIUS = 2414.02;  // in meters (1.5 miles)

// Rough edges of my zone. Move, add or remove points to reshape it, but keep
// them in order: they go clockwise, like walking around the edge of the zone.
const HOUSTON_STREET = [
    // From west to east
    { lat: 40.729173, lng: -74.011792 },  // Hudson River
    { lat: 40.7292, lng: -74.0111 },
    { lat: 40.7284, lng: -74.0031 },
    { lat: 40.7277, lng: -74.0014 },
    { lat: 40.7253, lng: -73.9965 },
    { lat: 40.7243, lng: -73.9928 },
    { lat: 40.7230, lng: -73.9888 },
    { lat: 40.7207, lng: -73.9814 },
    { lat: 40.7188, lng: -73.9749 },
    { lat: 40.7182, lng: -73.9728 }       // East River
];
const EAST_RIVER = [
    // Down the East River, just off the Manhattan shore
    { lat: 40.7135, lng: -73.9748 },
    { lat: 40.7105, lng: -73.9765 },
    { lat: 40.709378, lng: -73.986431 }
    // { lat: 40.7092, lng: -73.9800 }
];
// (the curved Brooklyn edge goes here: see buildBrooklynArc)
const HARBOR_TO_HUDSON = [
    // Between Brooklyn and Governors Island, then around the Battery
    { lat: 40.6935, lng: -74.0085 },
    { lat: 40.6990, lng: -74.0140 },
    { lat: 40.7015, lng: -74.0175 },
    // Up the Hudson River, just off the Manhattan shore
    { lat: 40.7040, lng: -74.0200 },
    { lat: 40.7065, lng: -74.0200 },
    { lat: 40.7130, lng: -74.0185 }, // left of North Cove (irrelevant)
    { lat: 40.719029, lng: -74.017339 }, // top left corner of battery park city
    { lat: 40.718693, lng: -74.013593 } // pulling zone back to west shore
    // (the zone then joins back up with the start of HOUSTON_STREET)
    // { lat: 40.719029, lng: -74.017339 }, // left of laight street (OLD)
    // { lat: 40.7295, lng: -74.0150 } // left of houston street (OLD)
];

// A line across lower Manhattan, from the Hudson River to the East River
const CANAL_STREET_PATH = [
    // Along Canal Street, from west to east
    { lat: 40.725312, lng: -74.012493 },  // Hudson River
    { lat: 40.7249, lng: -74.0096 },
    { lat: 40.7235, lng: -74.0077 },
    { lat: 40.7225, lng: -74.0064 },
    { lat: 40.72143, lng: -74.00471 },
    { lat: 40.7194, lng: -74.00188 },
    { lat: 40.71724, lng: -73.99888 },
    { lat: 40.71602, lng: -73.99545 },
    { lat: 40.71501, lng: -73.99223 },
    { lat: 40.71413, lng: -73.98932 },  // Canal Street meets East Broadway
    { lat: 40.71432, lng: -73.98717 },  // East Broadway meets Clinton Street
    // Down Clinton Street
    { lat: 40.7130, lng: -73.98698 },
    { lat: 40.7107, lng: -73.98662 },
    { lat: 40.709378, lng: -73.986431 }     // East River
];

const LINE_THICKNESS = 3;  // in pixels, for the yellow lines

// A rectangle around the five boroughs. Search looks inside it first.
const NYC_BOUNDS = { north: 40.92, south: 40.49, east: -73.70, west: -74.26 };

// A clicked pin shows the nearest street corner if it's within the first
// distance. If not, it shows the closest numbered address within the second.
// If there's nothing close enough (like in the river), it shows coordinates.
const MAX_CORNER_DISTANCE = 150;   // in meters
const MAX_ADDRESS_DISTANCE = 250;  // in meters


// ----------- PAGE ELEMENTS

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const suggestionsBox = document.getElementById("suggestions-box");
const suggestionsList = document.getElementById("suggestions-list");
const searchMessage = document.getElementById("search-message");
const transitCheckbox = document.getElementById("transit-checkbox");
const namesCheckbox = document.getElementById("names-checkbox");
const resetButton = document.getElementById("reset-button");
const exitButton = document.getElementById("exit-button");
const mapButtons = document.getElementById("map-buttons");
const pinRows = document.getElementById("pin-rows");
const copyButton = document.getElementById("copy-button");


// ----------- VALUES THAT CHANGE WHILE THE PAGE RUNS

let map;
let transitLayer;
let sessionToken = null;  // groups the requests of one search together for billing
let typingTimer;          // lets us wait for a pause in typing
let latestSearch = 0;     // lets us ignore answers to out-of-date searches
let shownPredictions = null;  // the suggestions on screen now, or null if there are none

const pins = [];          // every pin, in order. Each has an address, a marker, and maybe a ghost.
let clickTimer;           // lets us tell a single click from a double-click
let hoveredPin = null;    // the pin showing an "x": the mouse is on it, or it was tapped once
let usingTouch = false;   // true if the last thing to touch the screen was a finger, not a mouse
let copyTimer;            // changes "Copied!" back to "Copy table"


// ----------- MAP SCRIPTING

// Google calls this function once its code has loaded
// (see "callback=initMap" at the bottom of index.html)
function initMap() {
    map = new google.maps.Map(document.getElementById("map"), {
        center: NYC_CENTER,
        zoom: DEFAULT_ZOOM,
        mapTypeId: "hybrid",    // satellite photos plus street names
        clickableIcons: false,
        isFractionalZoomEnabled: true,  // allow in-between zooms like 12.4, not just 12 or 13
        gestureHandling: "greedy",      // scrolling over the map always zooms it
        fullscreenControl: false,       // the map already fills the page
        // Put the Map/Satellite buttons in the bottom left corner, above the Google logo
        mapTypeControlOptions: { position: google.maps.ControlPosition.LEFT_BOTTOM }
    });

    // Stack our own buttons on top of the Map/Satellite ones
    map.controls[google.maps.ControlPosition.LEFT_BOTTOM].push(mapButtons);
    mapButtons.hidden = false;

    // "Reset view" goes in the bottom right, to the left of pegman
    // (styles.css sets the exact spot)
    map.getDiv().append(resetButton);
    resetButton.hidden = false;

    // Subway (and other transit) lines, shown or hidden by the checkbox
    transitLayer = new google.maps.TransitLayer();
    updateTransitLines();
    transitCheckbox.addEventListener("change", updateTransitLines);

    // Names of businesses, parks and other places, shown or hidden by the checkbox
    updatePlaceNames();
    namesCheckbox.addEventListener("change", updatePlaceNames);

    const brooklynArc = buildBrooklynArc();

    // DIMMED ZONE (turned off): to bring it back, uncomment the next line
    // and the dimOutsideZone function further down
    // dimOutsideZone([...HOUSTON_STREET, ...EAST_RIVER, ...brooklynArc, ...HARBOR_TO_HUDSON]);

    // The yellow lines. Two of them sit exactly on the edge of the zone.
    drawLine(HOUSTON_STREET);
    drawLine(brooklynArc);
    drawLine(CANAL_STREET_PATH);

    // Go back to the starting view
    resetButton.addEventListener("click", function() {
        map.setCenter(NYC_CENTER);
        map.setZoom(DEFAULT_ZOOM);
    });

    setUpStreetView();
    copyButton.addEventListener("click", copyTable);
    setUpPins();

    // Start listening to the search box now that Google's code is ready
    searchInput.addEventListener("input", handleTyping);
    searchForm.addEventListener("submit", handleEnter);
}

// Shows the transit lines if the box is checked, and hides them if it isn't
function updateTransitLines() {
    if (transitCheckbox.checked) {
        transitLayer.setMap(map);
    } else {
        transitLayer.setMap(null);  // null means "not on any map"
    }
}

// Shows the names and icons of places if the box is checked, and hides them if
// it isn't. Google calls these places "poi", for "points of interest".
function updatePlaceNames() {
    const visibility = namesCheckbox.checked ? "on" : "off";
    map.setOptions({
        styles: [
            { featureType: "poi", elementType: "labels", stylers: [{ visibility: visibility }] }
        ]
    });
}

// Drops a pin where Street View opens, and shows an exit button while it's open
function setUpStreetView() {
    const streetView = map.getStreetView();
    let startingPin = null;  // the pin for the spot where pegman was dropped

    streetView.setOptions({ enableCloseButton: false });  // Google's own is hidden behind the search panel

    exitButton.addEventListener("click", function() {
        streetView.setVisible(false);
    });

    // This runs however Street View opens or closes, including with the Esc key
    streetView.addListener("visible_changed", function() {
        const isOpen = streetView.getVisible();
        exitButton.hidden = !isOpen;
        resetButton.hidden = isOpen;  // it only makes sense on the map

        if (isOpen) {
            // Wait a moment, so Street View has settled on its exact position
            setTimeout(function() {
                const position = streetView.getPosition();
                if (!position) {
                    return;
                }
                addClickedPin(position);
                startingPin = pins[pins.length - 1];  // the one we just added
                // Pins show up in Street View too, and this one would be right
                // in your face, so keep it hidden until you exit
                startingPin.marker.setVisible(!streetView.getVisible());
            }, 500);
        } else if (startingPin) {
            startingPin.marker.setVisible(true);
            startingPin = null;
        }
    });
}

// Makes the points of the Brooklyn edge: part of the 1.5 mile circle around
// WTC_CORNER. Degrees work like a compass: 90 is east and 180 is south.
function buildBrooklynArc() {
    const arc = [];
    for (let degrees = 105; degrees <= 168; degrees++) {
        arc.push(google.maps.geometry.spherical.computeOffset(WTC_CORNER, CIRCLE_RADIUS, degrees));
    }
    return arc;
}

// Draws a yellow line through a list of points. A Polyline is like a Polygon,
// but it doesn't join the last point back to the first.
function drawLine(points) {
    new google.maps.Polyline({
        map: map,
        path: points,
        strokeColor: "yellow",
        strokeWeight: LINE_THICKNESS,
        clickable: false
    });
}

// DIMMED ZONE (turned off): uncomment from here down to "END OF DIMMED ZONE"
// Covers the map with a see-through dark sheet that has a zone-shaped hole in it
// function dimOutsideZone(zone) {
//     // The sheet: a huge rectangle, listed clockwise
//     const west = WTC_CORNER.lng - 85;
//     const east = WTC_CORNER.lng + 85;
//     const sheet = [
//         { lat: 85, lng: west },
//         { lat: 85, lng: east },
//         { lat: -85, lng: east },
//         { lat: -85, lng: west }
//     ];
//
//     // The hole must go the opposite way (counterclockwise) to count as a hole.
//     // slice() makes a copy, so reversing it doesn't change the original zone.
//     const hole = zone.slice().reverse();
//
//     new google.maps.Polygon({
//         map: map,
//         paths: [sheet, hole],
//         strokeWeight: 0,      // no outline
//         fillColor: "black",
//         fillOpacity: 0.2,     // 0 = no dimming, 1 = solid black
//         clickable: false
//     });
// }
// END OF DIMMED ZONE


// ----------- PINS

function setUpPins() {
    // Remember whether a finger or a mouse is being used. "true" means we hear
    // about it before Google's own code does.
    window.addEventListener("pointerdown", checkForTouch, true);
    window.addEventListener("pointermove", checkForTouch, true);

    // Google only counts it as a click if the map wasn't dragged, so panning
    // never drops a pin. Double-clicking zooms in, so wait a moment to make
    // sure a click isn't the first half of a double-click.
    map.addListener("click", function(event) {
        clearTimeout(clickTimer);
        // On a touch screen, tapping away from a pin with an "x" just cancels the "x"
        if (usingTouch && hoveredPin) {
            setHoveredPin(null);
            return;
        }
        clickTimer = setTimeout(function() {
            addClickedPin(event.latLng);
        }, 300);
    });
    map.addListener("dblclick", function() {
        clearTimeout(clickTimer);
    });
}

// Adds a numbered pin to the map and the table, and returns it
function addPin(position, address) {
    const pin = { address: address, marker: null, ghost: null };
    pin.marker = createPinMarker(pin, { position: position });

    pins.push(pin);
    updatePins();
    return pin;
}

function checkForTouch(event) {
    usingTouch = event.pointerType === "touch";
}

// Puts a marker on the map that turns into an "x" when hovered over, and
// deletes its pin when clicked. Fingers can't hover, so on a touch screen the
// first tap shows the "x" and the second tap deletes the pin.
// Real pins and ghost pins are both made here, so they behave the same way.
function createPinMarker(pin, options) {
    const marker = new google.maps.Marker({ map: map, title: "Delete this pin", ...options });
    marker.addListener("mouseover", function() {
        // Phones pretend a tap is also a mouse hovering, so ignore that
        if (!usingTouch) {
            setHoveredPin(pin);
        }
    });
    marker.addListener("mouseout", function() {
        if (!usingTouch) {
            setHoveredPin(null);
        }
    });
    marker.addListener("click", function() {
        if (usingTouch && hoveredPin !== pin) {
            setHoveredPin(pin);  // first tap
        } else {
            deletePin(pin);
        }
    });
    return marker;
}

// Drops the pin right away, then fills in its address once we've looked it up
async function addClickedPin(position) {
    const pin = addPin(position, "Looking up address...");
    const result = await describePosition(position);
    if (!pins.includes(pin)) {
        return;  // the pin was deleted while we were looking it up
    }

    pin.address = result.address;

    // GHOST PINS (turned off): to bring them back, uncomment from "if" to the last "}"
    // if (result.corner) {
    //     // The ghost: a see-through pin on the exact street corner
    //     pin.ghost = createPinMarker(pin, {
    //         position: result.corner,
    //         opacity: 0.5,
    //         zIndex: -1000000  // keep it underneath the real pins
    //     });
    // }

    updatePins();
}

function deletePin(pin) {
    if (!pins.includes(pin)) {
        return;  // already deleted, like by the first half of a double-click
    }
    if (hoveredPin === pin) {
        hoveredPin = null;
    }
    pin.marker.setMap(null);  // take it off the map
    if (pin.ghost) {
        pin.ghost.setMap(null);
    }
    pins.splice(pins.indexOf(pin), 1);  // take it out of the list
    updatePins();
}

// Moves the "x" to this pin, or removes it if "pin" is null
function setHoveredPin(pin) {
    const oldPin = hoveredPin;
    hoveredPin = pin;
    if (oldPin) {
        updatePinLabel(oldPin);  // back to its number
    }
    if (pin) {
        updatePinLabel(pin);
    }
}

// Writes the pin's number on it, or an "x" if it's the hovered one
function updatePinLabel(pin) {
    const number = pins.indexOf(pin) + 1;  // lists count from 0, but people count from 1
    if (number === 0) {
        return;  // indexOf gives -1 when the pin isn't in the list, so it was deleted
    }

    const label = { text: String(number), color: "white", fontWeight: "bold" };
    if (pin === hoveredPin) {
        label.text = "×";
        label.fontSize = "22px";
    }
    pin.marker.setLabel(label);
    if (pin.ghost) {
        pin.ghost.setLabel(label);
    }
}

// Numbers the pins 1, 2, 3... and rebuilds the table to match
function updatePins() {
    pinRows.replaceChildren();  // remove the old rows

    pins.forEach(function(pin, index) {
        const number = index + 1;
        updatePinLabel(pin);

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "×";
        button.setAttribute("aria-label", "Delete location " + number);  // for screen readers
        button.addEventListener("click", function() {
            deletePin(pin);
        });

        const row = pinRows.insertRow();
        row.insertCell().textContent = String(number);
        row.insertCell().textContent = pin.address;
        row.insertCell().append(button);
    });

    copyButton.disabled = pins.length === 0;  // nothing to copy without pins
}

// Copies the table as plain text: a tab between columns, a new line between rows
async function copyTable() {
    const lines = ["Locations Visited"];  // "\t" means a tab
    pins.forEach(function(pin, index) {
        lines.push(String(index + 1) + ". " + pin.address);
    });

    try {
        await navigator.clipboard.writeText(lines.join("\n"));  // "\n" means a new line
        copyButton.textContent = "Copied!";
    } catch (error) {
        console.error(error);
        copyButton.textContent = "Copy failed";
    }

    // Change the button's text back after 2 seconds
    clearTimeout(copyTimer);
    copyTimer = setTimeout(function() {
        copyButton.textContent = "Copy Locations";
    }, 2000);
}


// ----------- ADDRESSES FOR CLICKED PINS

// Tries the nearest cross streets, then the closest numbered address, and
// falls back to plain coordinates if neither one works. Returns the text to
// show, plus the position of the street corner if that's what it found.
async function describePosition(position) {
    const corner = findCrossStreets(position);
    if (corner) {
        return { address: corner.name, corner: corner.position };
    }

    try {
        const address = await findNumberedAddress(position);
        if (address) {
            return { address: address, corner: null };
        }
    } catch (error) {
        console.error("Address lookup failed:", error);
    }

    const coordinates = position.lat().toFixed(5) + ", " + position.lng().toFixed(5);
    return { address: coordinates, corner: null };
}

// Returns the name and position of the closest street corner, or null if none is
// close enough. STREET_CORNERS is the long list in street-corners.js.
function findCrossStreets(position) {
    let closest = null;
    let closestDistance = MAX_CORNER_DISTANCE;
    for (const [lat, lng, name] of STREET_CORNERS) {
        const corner = { lat: lat, lng: lng };
        const distance = google.maps.geometry.spherical.computeDistanceBetween(position, corner);
        if (distance <= closestDistance) {
            closest = { name: name, position: corner };
            closestDistance = distance;
        }
    }
    return closest;
}

// Asks Google for addresses near a position, and returns the closest one that
// has a house number, or null if there isn't one close enough
async function findNumberedAddress(position) {
    const { Geocoder } = await google.maps.importLibrary("geocoding");
    const response = await new Geocoder().geocode({ location: position, fulfillOnZeroResults: true });

    let closest = null;
    let closestDistance = MAX_ADDRESS_DISTANCE;
    for (const result of response.results) {
        const hasNumber = result.address_components.some(function(part) {
            return part.types.includes("street_number");
        });
        const distance = google.maps.geometry.spherical.computeDistanceBetween(position, result.geometry.location);
        if (hasNumber && distance <= closestDistance) {
            closest = result.formatted_address;
            closestDistance = distance;
        }
    }
    return closest;
}


// ----------- SEARCH

// Runs on every change to the text. Waits for a 500ms pause before searching,
// so we don't send Google a request for every single letter.
function handleTyping() {
    clearTimeout(typingTimer);
    latestSearch++;  // any search still in progress is now out of date
    hideSuggestions();
    searchMessage.textContent = "";
    typingTimer = setTimeout(async function() {
        const predictions = await getPredictions();
        if (predictions) {
            showSuggestions(predictions);
        }
    }, 500);
}

// Runs when Enter is pressed: pick the top result
async function handleEnter(event) {
    event.preventDefault();  // stop the form from reloading the page
    clearTimeout(typingTimer);

    // Reuse the suggestions already found for this text. Only ask Google
    // if there aren't any yet (Enter was pressed before they arrived).
    let predictions = shownPredictions;
    if (predictions === null) {
        predictions = await getPredictions();
    }

    if (predictions && predictions.length > 0) {
        selectPlace(predictions[0]);
    }
}

// Asks Google for suggestions. Returns a list of them, or null if there was
// nothing to search for, something went wrong, or a newer search has started.
async function getPredictions() {
    latestSearch++;
    const thisSearch = latestSearch;

    const text = searchInput.value.trim();
    if (text === "") {
        return null;
    }

    if (sessionToken === null) {
        sessionToken = new google.maps.places.AutocompleteSessionToken();
    }

    try {
        // First look only inside NYC ("restriction" = nothing outside the rectangle)
        let predictions = await askGoogle({
            input: text,
            locationRestriction: NYC_BOUNDS,
            sessionToken: sessionToken
        });

        if (thisSearch !== latestSearch) {
            return null;
        }

        // Nothing in NYC? Then look everywhere ("bias" = prefer NYC, but allow anywhere)
        if (predictions.length === 0) {
            predictions = await askGoogle({
                input: text,
                locationBias: NYC_BOUNDS,
                sessionToken: sessionToken
            });

            if (thisSearch !== latestSearch) {
                return null;
            }
        }

        searchMessage.textContent = predictions.length === 0 ? "No places found." : "";
        return predictions;
    } catch (error) {
        console.error(error);
        if (thisSearch === latestSearch) {
            searchMessage.textContent = "Search failed. Open the browser console for details.";
        }
        return null;
    }
}

// Sends one autocomplete request to Google and returns the list of places in the answer
async function askGoogle(request) {
    const response = await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
    return response.suggestions
        .map(function(suggestion) { return suggestion.placePrediction; })
        .filter(function(prediction) { return prediction; });
}

// Makes one clickable button per suggestion
function showSuggestions(predictions) {
    shownPredictions = predictions;
    suggestionsList.replaceChildren();  // remove the old suggestions

    for (const prediction of predictions) {
        const button = document.createElement("button");
        button.type = "button";  // so clicking it doesn't submit the form
        button.textContent = prediction.text.text;
        button.addEventListener("click", function() {
            selectPlace(prediction);
        });

        const item = document.createElement("li");
        item.append(button);
        suggestionsList.append(item);
    }

    suggestionsBox.hidden = predictions.length === 0;
}

function hideSuggestions() {
    shownPredictions = null;
    suggestionsBox.hidden = true;
}

// Looks up where the chosen place is, then drops a numbered pin and centers the map there
async function selectPlace(prediction) {
    clearTimeout(typingTimer);
    latestSearch++;  // any search still in progress is now out of date

    hideSuggestions();
    searchMessage.textContent = "";
    searchInput.value = "";  // ready for the next address

    // Choosing a place ends this search session; the next search gets a new token
    sessionToken = null;

    try {
        // A suggestion is only a name, so ask Google for the location too
        const place = prediction.toPlace();
        await place.fetchFields({ fields: ["location"] });

        addPin(place.location, prediction.text.text);
        map.setCenter(place.location);
        map.setZoom(15);
    } catch (error) {
        console.error(error);
        searchMessage.textContent = "Could not load " + prediction.text.text + ". Open the browser console for details.";
    }
}
