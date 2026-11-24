import React, { FC } from "react";

import { graphql, StaticQuery } from "gatsby";
import {
  GatsbyImage,
  GatsbyImageProps,
  IGatsbyImageData,
} from "gatsby-plugin-image";
import { FileSystemNode } from "gatsby-source-filesystem";

interface Props extends Omit<GatsbyImageProps, "image"> {
  path: string;
}

interface Data {
  images: {
    edges: Array<{
      node: FileSystemNode & {
        childImageSharp: {
          gatsbyImageData: IGatsbyImageData;
        };
      };
    }>;
  };
}

const Image: FC<Props> = ({ path, ...rest }: Props) => (
  <StaticQuery
    query={graphql`
      query {
        images: allFile(
          filter: { ext: { regex: "/png|jpg|jpeg|webp|tif|tiff/" } }
        ) {
          edges {
            node {
              # absolutePath 를 쓰지 않는다. 쿼리 결과가 page-data JSON 으로
              # 그대로 배포돼서 빌드 머신의 절대경로가 공개된다.
              relativePath
              childImageSharp {
                gatsbyImageData(formats: [AUTO, WEBP, AVIF])
              }
            }
          }
        }
      }
    `}
    render={(data: Data) => {
      const { images: { edges = [] } = {} } = data;
      /*
       * relativePath 는 content/ 기준 상대경로라 선행 슬래시가 없다.
       * config 의 photo 는 "/photo.png" 형태로 들어오므로 맞춰서 떼어낸다.
       */
      const target = path.startsWith("/") ? path.slice(1) : path;
      const image = edges.find(({ node }) =>
        node.relativePath.includes(target),
      );

      if (!image) {
        return null;
      }

      const {
        node: { childImageSharp },
      } = image;

      return <GatsbyImage {...rest} image={childImageSharp.gatsbyImageData} />;
    }}
  />
);

export default Image;
