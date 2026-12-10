import React from 'react';
import { render, screen } from '@testing-library/react';
import Address from './Address';

const mockMapViewProps = {};

jest.mock('../MapView/MapView', () => {
  return {
    __esModule: true,
    default: (props) => {
      Object.assign(mockMapViewProps, props);
      return null;
    },
  };
});

test('restores saved map point and address when returning to map view', () => {
  const mapPoint = 'https://www.google.com/maps/search/?api=1&query=52.48,-1.89';
  const mapLocation = { latitude: 52.48, longitude: -1.89 };
  const { container } = render(
    <Address
      name="address"
      defaultValue={{
        value: [
          ['mapPoint', mapPoint],
          ['address', 'Birmingham'],
        ],
      }}
      required={false}
      register={jest.fn()}
      errors={[]}
      inputs={[]}
      unregister={jest.fn()}
      allowMapView
      mapViewMode
      mapLocation={mapLocation}
      onMapLocationChange={jest.fn()}
    />
  );

  expect(screen.getByText('List view')).toBeInTheDocument();
  expect(container.querySelector('input[name="mapPoint"]')).toHaveValue(mapPoint);
  expect(container.querySelector('input[name="address"]')).toHaveValue('Birmingham');
  expect(mockMapViewProps).toEqual(
    expect.objectContaining({
      initialMapPoint: mapPoint,
      initialAddress: 'Birmingham',
      mapLocation,
    })
  );
});
